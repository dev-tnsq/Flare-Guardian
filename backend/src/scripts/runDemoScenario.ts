/**
 * Scripted end-to-end demo scenario, exactly as the tech spec recommends for demo
 * reliability: instead of hoping a real market move happens live on stage, this drives
 * the whole flow deterministically against the deployed Coston2 contracts using the
 * operator wallet as the demo persona.
 *
 * Steps: faucet tokens -> deposit collateral -> borrow -> fund a rescue reserve -> create
 * a policy -> register for watching -> crash the price via the oracle's demo override ->
 * poll until the watcher (running in `npm run dev`) fires a rescue -> print before/after.
 *
 * Run with the backend dev server already running in another terminal:
 *   npm run demo:scenario
 */
import "dotenv/config";
import { publicClient, operatorAccount, operatorWalletClient, abis } from "../lib/chain.js";
import { requireDeployed } from "../config.js";

const API_BASE = process.env.DEMO_API_BASE ?? "http://localhost:8787/api";
const WAD = 10n ** 18n;

async function post(path: string, body?: unknown): Promise<any> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${path} -> ${res.status}: ${await res.text()}`);
  return res.json();
}

async function get(path: string): Promise<any> {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) throw new Error(`${path} -> ${res.status}: ${await res.text()}`);
  return res.json();
}

async function writeTx(label: string, args: Parameters<typeof publicClient.simulateContract>[0]) {
  const { request } = await publicClient.simulateContract({ ...args, account: operatorAccount });
  const hash = await operatorWalletClient.writeContract(request);
  await publicClient.waitForTransactionReceipt({ hash });
  console.log(`  ✓ ${label} (${hash})`);
  return hash;
}

async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  const c = requireDeployed();
  const user = operatorAccount.address;
  console.log(`Flare Guardian demo scenario — persona wallet: ${user}\n`);

  console.log("0) Minting demo collateral + debt tokens to the persona wallet (faucet)...");
  await writeTx("mFXRP faucet()", { address: c.mockCollateral, abi: abis.MockERC20, functionName: "faucet", args: [] });
  await writeTx("mUSDx faucet()", { address: c.mockDebt, abi: abis.MockERC20, functionName: "faucet", args: [] });

  console.log("1) Approving pool to pull collateral/debt tokens...");
  await writeTx("approve collateral", {
    address: c.mockCollateral,
    abi: abis.MockERC20,
    functionName: "approve",
    args: [c.lendingPool, 2n ** 200n],
  });
  await writeTx("approve debt token", {
    address: c.mockDebt,
    abi: abis.MockERC20,
    functionName: "approve",
    args: [c.lendingPool, 2n ** 200n],
  });

  console.log("2) Depositing 100 mFXRP collateral...");
  await writeTx("depositCollateral(100)", {
    address: c.lendingPool,
    abi: abis.MockLendingPool,
    functionName: "depositCollateral",
    args: [100n * WAD],
  });

  // Size the borrow off the *real* live FTSOv2 price (not a hardcoded guess) so the
  // resulting position always lands just above the rescue threshold, regardless of where
  // XRP/USD actually is right now.
  const BPS = 10_000n;
  const LIQ_THRESHOLD_BPS = 8000n; // must match Deploy.s.sol
  const TARGET_HF = (120n * WAD) / 100n; // 1.20 — just above the 1.18 rescue threshold

  const priceWad = (await publicClient.readContract({
    address: c.lendingPool,
    abi: abis.MockLendingPool,
    functionName: "currentPriceWad",
  })) as bigint;

  const posView = (await publicClient.readContract({
    address: c.positionAdapter,
    abi: abis.PositionAdapter,
    functionName: "getPosition",
    args: [c.marketKey, user],
  })) as { collateralAmount: bigint; debtAmount: bigint };

  const collateralValue = (posView.collateralAmount * priceWad) / WAD;
  const desiredDebt = (collateralValue * LIQ_THRESHOLD_BPS * WAD) / (BPS * TARGET_HF);
  const borrowAmount = desiredDebt > posView.debtAmount ? desiredDebt - posView.debtAmount : 0n;

  console.log(`   live XRP/USD price: $${(Number(priceWad) / 1e18).toFixed(4)}`);
  if (borrowAmount > 0n) {
    console.log(`3) Borrowing ${(Number(borrowAmount) / 1e18).toFixed(2)} mUSDx (targets HF ≈ 1.20)...`);
    await writeTx("borrow", {
      address: c.lendingPool,
      abi: abis.MockLendingPool,
      functionName: "borrow",
      args: [borrowAmount],
    });
  } else {
    console.log("3) Already borrowed enough from a prior run — skipping borrow.");
  }

  const reserveAmount = (desiredDebt * 40n) / 100n; // 40% of debt, comfortably above the 25% action cap
  console.log(`4) Funding a ${(Number(reserveAmount) / 1e18).toFixed(2)} mUSDx rescue reserve...`);
  await writeTx("depositDebtReserve", {
    address: c.lendingPool,
    abi: abis.MockLendingPool,
    functionName: "depositDebtReserve",
    args: [reserveAmount],
  });

  console.log("5) Creating rescue policy (warning 1.30, rescue 1.18, 25% max action, 1% slippage, SAFE_UNWIND fallback)...");
  try {
    await writeTx("createPolicy", {
      address: c.policyRegistry,
      abi: abis.PolicyRegistry,
      functionName: "createPolicy",
      args: [(13n * WAD) / 10n, (118n * WAD) / 100n, 2500, 100, 3, `0x${"11".repeat(32)}`],
    });
  } catch (err) {
    console.log("  (policy likely already exists, continuing)", (err as Error).message.slice(0, 120));
  }

  console.log("6) Registering with the watcher...");
  await post("/track", { address: user });

  console.log("\n7) Checking position before the crash:");
  const before = await get(`/position/${user}`);
  console.log(`   HF = ${(Number(before.position.healthFactorWad) / 1e18).toFixed(4)}, status = ${before.position.status}`);

  console.log("\n8) Simulating a 30% XRP price crash via the oracle demo override...");
  await post("/demo/crash", { address: user, dropPct: 30 });

  console.log("9) Waiting for the watcher to detect and rescue the position (polling /position every 3s)...");
  for (let i = 0; i < 20; i++) {
    await sleep(3000);
    const status = await get(`/position/${user}`);
    const hf = Number(status.position.healthFactorWad) / 1e18;
    console.log(`   [t+${(i + 1) * 3}s] HF = ${hf.toFixed(4)}, status = ${status.position.status}`);
    if (status.position.status !== "critical") {
      console.log("\n✅ Position rescued. Recent decisions:");
      const decisions = await get(`/decisions?address=${user}`);
      console.log(JSON.stringify(decisions.decisions.slice(0, 3), null, 2));
      return;
    }
  }
  console.log("\n⚠️  No rescue observed within the poll window — is `npm run dev` running with the watcher active?");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
