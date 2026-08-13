import { Router } from "express";
import { isAddress, type Address } from "viem";
import { config, isDeployed, requireDeployed } from "../config.js";
import { abis, publicClient, operatorAccount, operatorWalletClient } from "../lib/chain.js";
import { getPosition, getPolicy, getReserves } from "../lib/reader.js";
import { decide, ActionType, signDecision } from "../lib/policyEngine.js";
import { simulateAction, simulateAuto, runBacktest } from "../lib/simulation.js";
import { executeOnChain } from "../lib/executor.js";
import { db, trackUser, untrackUser, recordDecision, updateDecision } from "../lib/store.js";
import { bus, emitEvent } from "../lib/events.js";
import { healthFactorWad, classifyStatus, ltvBps, MAX_UINT256 } from "../lib/rescueMath.js";

export const api = Router();

function requireAddress(value: unknown): Address {
  if (typeof value !== "string" || !isAddress(value)) {
    throw Object.assign(new Error("invalid address"), { status: 400 });
  }
  return value;
}

api.get("/health", (_req, res) => {
  res.json({ ok: true, deployed: isDeployed(), chainId: config.chainId, watchIntervalMs: config.watchIntervalMs });
});

api.get("/market", async (_req, res, next) => {
  try {
    const c = requireDeployed();
    const liqThreshold = await publicClient.readContract({
      address: c.lendingPool,
      abi: abis.MockLendingPool,
      functionName: "liquidationThresholdBps",
    });
    const price = await publicClient.readContract({
      address: c.lendingPool,
      abi: abis.MockLendingPool,
      functionName: "currentPriceWad",
    });
    res.json({
      contracts: c,
      liquidationThresholdBps: (liqThreshold as bigint).toString(),
      currentPriceWad: (price as bigint).toString(),
    });
  } catch (err) {
    next(err);
  }
});

api.post("/track", async (req, res, next) => {
  try {
    const address = requireAddress(req.body?.address);
    await trackUser(address);
    res.json({ ok: true, tracked: db.data.trackedUsers });
  } catch (err) {
    next(err);
  }
});

api.post("/untrack", async (req, res, next) => {
  try {
    const address = requireAddress(req.body?.address);
    await untrackUser(address);
    res.json({ ok: true, tracked: db.data.trackedUsers });
  } catch (err) {
    next(err);
  }
});

api.get("/position/:address", async (req, res, next) => {
  try {
    const address = requireAddress(req.params.address);
    const [position, policy, reserves] = await Promise.all([getPosition(address), getPolicy(address), getReserves(address)]);
    const hf = healthFactorWad(position);
    const status = classifyStatus(hf, policy.warningThresholdWad, policy.rescueThresholdWad);

    res.json({
      address,
      position: {
        collateralAmount: position.collateralAmount.toString(),
        debtAmount: position.debtAmount.toString(),
        priceWad: position.priceWad.toString(),
        liquidationThresholdBps: position.liquidationThresholdBps.toString(),
        healthFactorWad: hf === MAX_UINT256 ? null : hf.toString(),
        ltvBps: ltvBps(position).toString(),
        status,
      },
      policy: {
        warningThresholdWad: policy.warningThresholdWad.toString(),
        rescueThresholdWad: policy.rescueThresholdWad.toString(),
        maxActionSizeBps: policy.maxActionSizeBps.toString(),
        slippageLimitBps: policy.slippageLimitBps.toString(),
        emergencyFallback: policy.emergencyFallback,
        active: policy.active,
      },
      reserves: {
        debtReserve: reserves.debtReserve.toString(),
        collateralReserve: reserves.collateralReserve.toString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

api.get("/decisions", (req, res) => {
  const address = typeof req.query.address === "string" ? req.query.address.toLowerCase() : undefined;
  const decisions = address ? db.data.decisions.filter((d) => d.user.toLowerCase() === address) : db.data.decisions;
  res.json({ decisions: decisions.slice(0, 100) });
});

api.get("/ticks/:address", (req, res) => {
  const address = req.params.address.toLowerCase();
  const ticks = db.data.ticks.filter((t) => t.user.toLowerCase() === address).slice(0, 200);
  res.json({ ticks });
});

api.get("/proofs/:address", async (req, res, next) => {
  try {
    const address = requireAddress(req.params.address);
    const c = requireDeployed();
    const ids = (await publicClient.readContract({
      address: c.proofRegistry,
      abi: abis.ProofRegistry,
      functionName: "getUserHistory",
      args: [address],
    })) as `0x${string}`[];

    const records = await Promise.all(
      ids.map((id) =>
        publicClient.readContract({
          address: c.proofRegistry,
          abi: abis.ProofRegistry,
          functionName: "getDecision",
          args: [id],
        })
      )
    );

    const serialized = records.map((r: any) => ({
      user: r.user,
      action: r.action,
      amount: r.amount.toString(),
      healthFactorBefore: r.healthFactorBefore.toString(),
      healthFactorAfter: r.healthFactorAfter.toString(),
      decisionId: r.decisionId,
      attesterSignature: r.attesterSignature,
      attester: r.attester,
      blockNumber: r.blockNumber.toString(),
      timestamp: r.timestamp.toString(),
    }));

    res.json({ proofs: serialized });
  } catch (err) {
    next(err);
  }
});

api.post("/simulate", async (req, res, next) => {
  try {
    const address = requireAddress(req.body?.address);
    const [position, policy, reserves] = await Promise.all([getPosition(address), getPolicy(address), getReserves(address)]);

    if (req.body?.action !== undefined && req.body?.amount !== undefined) {
      const action = Number(req.body.action) as ActionType;
      const amount = BigInt(req.body.amount);
      res.json(simulateAction(position, policy, action, amount));
    } else {
      res.json(simulateAuto(address, position, policy, reserves));
    }
  } catch (err) {
    next(err);
  }
});

api.get("/backtest/:address", async (req, res, next) => {
  try {
    const address = requireAddress(req.params.address);
    const [position, policy] = await Promise.all([getPosition(address), getPolicy(address)]);
    const days = req.query.days ? Number(req.query.days) : 14;
    const result = await runBacktest(position, policy, days);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

/** Manually triggers evaluation for a user right now instead of waiting for the next
 * watcher tick — used by the frontend's "check now" button. */
api.post("/evaluate/:address", async (req, res, next) => {
  try {
    const address = requireAddress(req.params.address);
    const [position, policy, reserves] = await Promise.all([getPosition(address), getPolicy(address), getReserves(address)]);
    const { decision, reason } = decide(address, position, policy, reserves);

    if (!decision) {
      return res.json({ triggered: false, reason });
    }

    const signature = await signDecision(decision);
    await recordDecision({
      decisionId: decision.decisionId,
      user: address,
      action: decision.action,
      amount: decision.amount.toString(),
      healthFactorBefore: decision.healthFactorBefore.toString(),
      expectedHealthFactorAfter: decision.expectedHealthFactorAfter.toString(),
      status: "signed",
      createdAt: new Date().toISOString(),
    });
    emitEvent({ type: "decision", decisionId: decision.decisionId, user: address, action: decision.action, status: "signed" });

    const outcome = await executeOnChain(decision, signature);
    await updateDecision(decision.decisionId, {
      status: "confirmed",
      txHash: outcome.txHash,
      healthFactorAfter: outcome.healthFactorAfter.toString(),
    });
    emitEvent({
      type: "decision",
      decisionId: decision.decisionId,
      user: address,
      action: decision.action,
      status: "confirmed",
      txHash: outcome.txHash,
    });

    res.json({ triggered: true, decisionId: decision.decisionId, txHash: outcome.txHash, healthFactorAfter: outcome.healthFactorAfter.toString() });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Demo-only convenience endpoints (all gated behind the operator/deployer key, which is
// a burner testnet key — never anything holding real funds).
// ---------------------------------------------------------------------------

api.post("/demo/crash", async (req, res, next) => {
  try {
    const c = requireDeployed();
    const dropPct = req.body?.dropPct !== undefined ? Number(req.body.dropPct) : 30;
    const currentPrice = (await publicClient.readContract({
      address: c.lendingPool,
      abi: abis.MockLendingPool,
      functionName: "currentPriceWad",
    })) as bigint;
    const newPrice = (currentPrice * BigInt(Math.round((100 - dropPct) * 100))) / 10_000n;

    const { request } = await publicClient.simulateContract({
      address: c.ftsoOracle,
      abi: abis.FtsoPriceOracle,
      functionName: "setDemoOverride",
      args: [true, newPrice],
      account: operatorAccount,
    });
    const hash = await operatorWalletClient.writeContract(request);
    await publicClient.waitForTransactionReceipt({ hash });

    const { request: syncReq } = await publicClient.simulateContract({
      address: c.lendingPool,
      abi: abis.MockLendingPool,
      functionName: "syncPriceFromOracle",
      account: operatorAccount,
    });
    const syncHash = await operatorWalletClient.writeContract(syncReq);
    await publicClient.waitForTransactionReceipt({ hash: syncHash });

    emitEvent({ type: "price", priceWad: newPrice.toString(), isDemo: true, timestamp: new Date().toISOString() });
    res.json({ ok: true, newPriceWad: newPrice.toString(), txHash: hash, syncTxHash: syncHash });
  } catch (err) {
    next(err);
  }
});

api.post("/demo/reset", async (_req, res, next) => {
  try {
    const c = requireDeployed();
    const { request } = await publicClient.simulateContract({
      address: c.ftsoOracle,
      abi: abis.FtsoPriceOracle,
      functionName: "setDemoOverride",
      args: [false, 0n],
      account: operatorAccount,
    });
    const hash = await operatorWalletClient.writeContract(request);
    await publicClient.waitForTransactionReceipt({ hash });
    res.json({ ok: true, txHash: hash });
  } catch (err) {
    next(err);
  }
});

api.post("/faucet", async (req, res, next) => {
  try {
    const address = requireAddress(req.body?.address);
    const c = requireDeployed();
    const results: Record<string, string> = {};
    for (const [label, token] of [
      ["collateral", c.mockCollateral],
      ["debt", c.mockDebt],
    ] as const) {
      if (!token) continue;
      const { request } = await publicClient.simulateContract({
        address: token,
        abi: abis.MockERC20,
        functionName: "mint",
        args: [address, 10_000n * 10n ** 18n],
        account: operatorAccount,
      });
      const hash = await operatorWalletClient.writeContract(request);
      await publicClient.waitForTransactionReceipt({ hash });
      results[label] = hash;
    }
    res.json({ ok: true, txHashes: results });
  } catch (err) {
    next(err);
  }
});

/** Server-Sent Events stream of watcher ticks / decisions / demo price changes, for a live activity feed. */
api.get("/stream", (req, res) => {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
  res.write("retry: 2000\n\n");

  const listener = (event: unknown) => {
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  };
  bus.on("event", listener);

  req.on("close", () => {
    bus.off("event", listener);
  });
});
