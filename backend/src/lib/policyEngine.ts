/**
 * TEE-mock confidential policy engine.
 *
 * This module is the piece that, in a production build, runs inside a Flare Confidential
 * Compute (FCC) enclave: it privately evaluates a user's rescue policy against the current
 * position and decides the smallest safe action to take, then signs the decision so
 * ExecutionRouter can verify it came from an attested source before moving any funds.
 *
 * FCC itself is still finishing rollout (community vote on Songbird activation was live as
 * of mid-2026 — see README), so here the "attestation" is a plain ECDSA signature from a
 * dedicated key (ATTESTER_PRIVATE_KEY) that never leaves this process and is never used to
 * submit transactions. Swapping this module for a real FCC compute extension later doesn't
 * change anything downstream — ExecutionRouter already only trusts a signature over a fixed
 * struct, not this specific signing mechanism.
 *
 * Decision policy (the part that would be the user's *private*, fully custom rule set in
 * a mature build — see README roadmap): try the least invasive action first, and only ever
 * fall all the way to SAFE_UNWIND if the user explicitly opted into it as their
 * emergencyFallback.
 */
import { keccak256, encodePacked, type Address, type Hex } from "viem";
import { attesterAccount, chain } from "./chain.js";
import { config } from "../config.js";
import {
  applyBpsCap,
  classifyStatus,
  deleverageAmountForTarget,
  healthFactorWad,
  repayAmountForTarget,
  addCollateralAmountForTarget,
  type PositionSnapshot,
} from "./rescueMath.js";

export enum ActionType {
  REPAY_DEBT = 0,
  ADD_COLLATERAL = 1,
  PARTIAL_DELEVERAGE = 2,
  SAFE_UNWIND = 3,
}

export interface PolicyBounds {
  warningThresholdWad: bigint;
  rescueThresholdWad: bigint;
  maxActionSizeBps: bigint;
  slippageLimitBps: bigint;
  emergencyFallback: ActionType;
  active: boolean;
}

export interface Reserves {
  debtReserve: bigint;
  collateralReserve: bigint;
}

export interface RescueDecision {
  user: Address;
  action: ActionType;
  amount: bigint;
  healthFactorBefore: bigint;
  expectedHealthFactorAfter: bigint;
  decisionId: Hex;
  deadline: bigint;
}

export interface EvaluationResult {
  decision: RescueDecision | null;
  reason: string;
}

/** Pure decision logic — no chain I/O, so it's trivially unit-testable. */
export function decide(user: Address, pos: PositionSnapshot, policy: PolicyBounds, reserves: Reserves): EvaluationResult {
  if (!policy.active) return { decision: null, reason: "policy inactive" };

  const hf = healthFactorWad(pos);
  const status = classifyStatus(hf, policy.warningThresholdWad, policy.rescueThresholdWad);
  if (status !== "critical") {
    return { decision: null, reason: `status is ${status}, above rescue threshold` };
  }

  // Aim to restore comfortably past the rescue line (up to the warning threshold),
  // not just barely clear it.
  const target = policy.warningThresholdWad;

  const tryRepay = () => {
    const raw = repayAmountForTarget(pos, target);
    const capped = applyBpsCap(raw, pos.debtAmount, policy.maxActionSizeBps);
    const amount = capped < reserves.debtReserve ? capped : reserves.debtReserve;
    return amount;
  };

  const tryAddCollateral = () => {
    const raw = addCollateralAmountForTarget(pos, target);
    const capped = applyBpsCap(raw, pos.collateralAmount, policy.maxActionSizeBps);
    const amount = capped < reserves.collateralReserve ? capped : reserves.collateralReserve;
    return amount;
  };

  const tryDeleverage = () => {
    const raw = deleverageAmountForTarget(pos, target, policy.slippageLimitBps);
    return applyBpsCap(raw, pos.collateralAmount, policy.maxActionSizeBps);
  };

  const repayAmount = tryRepay();
  if (repayAmount > 0n) {
    return buildDecision(user, ActionType.REPAY_DEBT, repayAmount, pos, hf, target);
  }

  const addCollateralAmount = tryAddCollateral();
  if (addCollateralAmount > 0n) {
    return buildDecision(user, ActionType.ADD_COLLATERAL, addCollateralAmount, pos, hf, target);
  }

  const deleverageAmount = tryDeleverage();
  if (deleverageAmount > 0n) {
    return buildDecision(user, ActionType.PARTIAL_DELEVERAGE, deleverageAmount, pos, hf, target);
  }

  if (policy.emergencyFallback === ActionType.SAFE_UNWIND) {
    return buildDecision(user, ActionType.SAFE_UNWIND, 0n, pos, hf, target);
  }

  return { decision: null, reason: "no reserve funds and no viable deleverage route; emergency fallback not authorized" };
}

function buildDecision(
  user: Address,
  action: ActionType,
  amount: bigint,
  pos: PositionSnapshot,
  hfBefore: bigint,
  expectedHfAfter: bigint
): EvaluationResult {
  const decisionId = keccak256(
    encodePacked(
      ["address", "uint8", "uint256", "uint256", "uint256"],
      [user, action, amount, BigInt(Date.now()), BigInt(Math.floor(Math.random() * 1_000_000_000))]
    )
  );
  const deadline = BigInt(Math.floor(Date.now() / 1000) + 3600);

  return {
    decision: { user, action, amount, healthFactorBefore: hfBefore, expectedHealthFactorAfter: expectedHfAfter, decisionId, deadline },
    reason: "ok",
  };
}

const RESCUE_DECISION_TYPES = {
  RescueDecision: [
    { name: "user", type: "address" },
    { name: "action", type: "uint8" },
    { name: "amount", type: "uint256" },
    { name: "healthFactorBefore", type: "uint256" },
    { name: "expectedHealthFactorAfter", type: "uint256" },
    { name: "decisionId", type: "bytes32" },
    { name: "deadline", type: "uint64" },
  ],
} as const;

/** Signs a RescueDecision with the TEE-mock attester key, EIP-712 style, matching
 * ExecutionRouter's on-chain domain exactly. */
export async function signDecision(decision: RescueDecision): Promise<Hex> {
  if (!config.contracts.executionRouter) {
    throw new Error("EXECUTION_ROUTER_ADDRESS not set — cannot build EIP-712 domain");
  }
  return attesterAccount.signTypedData({
    domain: {
      name: "FlareGuardianExecutionRouter",
      version: "1",
      chainId: chain.id,
      verifyingContract: config.contracts.executionRouter,
    },
    types: RESCUE_DECISION_TYPES,
    primaryType: "RescueDecision",
    message: {
      user: decision.user,
      action: decision.action,
      amount: decision.amount,
      healthFactorBefore: decision.healthFactorBefore,
      expectedHealthFactorAfter: decision.expectedHealthFactorAfter,
      decisionId: decision.decisionId,
      deadline: decision.deadline,
    },
  });
}
