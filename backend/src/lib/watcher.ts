/**
 * The watcher loop: on a timer, reads every tracked user's position + policy + reserves,
 * classifies risk, and — only when a policy is active and health factor has crossed the
 * user's rescue threshold — asks the TEE-mock policy engine for a decision, signs it, and
 * submits it through ExecutionRouter. Everything here is read-only against the chain until
 * the moment a rescue actually fires.
 */
import type { Address } from "viem";
import { db, recordDecision, recordTick, updateDecision } from "./store.js";
import { emitEvent } from "./events.js";
import { getPosition, getPolicy, getReserves } from "./reader.js";
import { decide, signDecision } from "./policyEngine.js";
import { executeOnChain } from "./executor.js";
import { healthFactorWad, classifyStatus } from "./rescueMath.js";
import { config, isDeployed } from "../config.js";

const inFlight = new Set<string>();

async function tickUser(user: Address) {
  const [position, policy, reserves] = await Promise.all([getPosition(user), getPolicy(user), getReserves(user)]);
  const hf = healthFactorWad(position);
  const status = classifyStatus(hf, policy.warningThresholdWad, policy.rescueThresholdWad);
  // Always the real numeric value (even for "no debt" -> MAX_UINT256) — consumers (the
  // frontend's formatHealthFactor) already render that sentinel value as "∞". A non-numeric
  // placeholder string here would break BigInt parsing on the other end.
  const hfStr = hf.toString();
  const timestamp = new Date().toISOString();

  await recordTick({ timestamp, user, healthFactorWad: hfStr, status });
  emitEvent({ type: "tick", user, healthFactorWad: hfStr, status, timestamp });

  if (status !== "critical") return;
  if (inFlight.has(user)) return;

  const { decision, reason } = decide(user, position, policy, reserves);
  if (!decision) {
    console.log(`[watcher] ${user}: critical but no viable route (${reason})`);
    return;
  }

  inFlight.add(user);
  try {
    const signature = await signDecision(decision);
    await recordDecision({
      decisionId: decision.decisionId,
      user,
      action: decision.action,
      amount: decision.amount.toString(),
      healthFactorBefore: decision.healthFactorBefore.toString(),
      expectedHealthFactorAfter: decision.expectedHealthFactorAfter.toString(),
      status: "signed",
      createdAt: new Date().toISOString(),
    });
    emitEvent({ type: "decision", decisionId: decision.decisionId, user, action: decision.action, status: "signed" });

    const outcome = await executeOnChain(decision, signature);
    await updateDecision(decision.decisionId, {
      status: "confirmed",
      txHash: outcome.txHash,
      healthFactorAfter: outcome.healthFactorAfter.toString(),
    });
    emitEvent({
      type: "decision",
      decisionId: decision.decisionId,
      user,
      action: decision.action,
      status: "confirmed",
      txHash: outcome.txHash,
    });
    console.log(`[watcher] rescued ${user}: action=${decision.action} amount=${decision.amount} tx=${outcome.txHash}`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await updateDecision(decision.decisionId, { status: "failed", reason: message });
    emitEvent({ type: "decision", decisionId: decision.decisionId, user, action: decision.action, status: "failed" });
    console.error(`[watcher] rescue failed for ${user}:`, message);
  } finally {
    inFlight.delete(user);
  }
}

export function startWatcher() {
  if (!isDeployed()) {
    console.warn("[watcher] contracts not deployed yet — watcher idle. Fill in backend/.env addresses to activate.");
    return;
  }
  console.log(`[watcher] starting, interval=${config.watchIntervalMs}ms`);

  const tick = async () => {
    const users = db.data.trackedUsers as Address[];
    for (const user of users) {
      try {
        await tickUser(user);
      } catch (err) {
        console.error(`[watcher] error ticking ${user}:`, err);
      }
    }
  };

  void tick();
  setInterval(() => void tick(), config.watchIntervalMs);
}
