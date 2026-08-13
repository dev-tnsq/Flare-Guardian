/**
 * Simulation / backtest engine — the MVP's "before/after simulation and backtest view".
 * Mirrors MockLendingPool's on-chain math exactly (same rescueMath helpers) so a preview
 * shown in the UI before a policy is created matches what would actually happen on-chain.
 */
import type { Address } from "viem";
import {
  BPS,
  WAD,
  classifyStatus,
  healthFactorWad,
  ltvBps,
  collateralValueWad,
  type PositionSnapshot,
  type RiskStatus,
} from "./rescueMath.js";
import { decide, ActionType, type PolicyBounds, type Reserves } from "./policyEngine.js";

export interface PositionSummary {
  collateralAmount: string;
  debtAmount: string;
  collateralValueWad: string;
  debtValueWad: string;
  healthFactorWad: string;
  ltvBps: string;
  status: RiskStatus;
}

function summarize(pos: PositionSnapshot, policy: Pick<PolicyBounds, "warningThresholdWad" | "rescueThresholdWad">): PositionSummary {
  const hf = healthFactorWad(pos);
  return {
    collateralAmount: pos.collateralAmount.toString(),
    debtAmount: pos.debtAmount.toString(),
    collateralValueWad: collateralValueWad(pos).toString(),
    debtValueWad: pos.debtAmount.toString(),
    healthFactorWad: hf.toString(),
    ltvBps: ltvBps(pos).toString(),
    status: classifyStatus(hf, policy.warningThresholdWad, policy.rescueThresholdWad),
  };
}

export interface SimulationResult {
  before: PositionSummary;
  after: PositionSummary;
  action: ActionType;
  actionLabel: string;
  amount: string;
  estimatedSlippageBps: string;
  estimatedProceedsWad: string;
  liquidationAvoided: boolean;
  reason: string;
}

const ACTION_LABELS: Record<ActionType, string> = {
  [ActionType.REPAY_DEBT]: "Repay debt from reserve",
  [ActionType.ADD_COLLATERAL]: "Top up collateral from reserve",
  [ActionType.PARTIAL_DELEVERAGE]: "Partial deleverage (sell collateral)",
  [ActionType.SAFE_UNWIND]: "Safe unwind (close position)",
};

/** Applies an action to a position snapshot exactly like MockLendingPool's guardian functions would. */
function applyAction(pos: PositionSnapshot, action: ActionType, amount: bigint, slippageBps: bigint): { after: PositionSnapshot; proceedsWad: bigint } {
  switch (action) {
    case ActionType.REPAY_DEBT: {
      const applied = amount > pos.debtAmount ? pos.debtAmount : amount;
      return { after: { ...pos, debtAmount: pos.debtAmount - applied }, proceedsWad: 0n };
    }
    case ActionType.ADD_COLLATERAL: {
      return { after: { ...pos, collateralAmount: pos.collateralAmount + amount }, proceedsWad: 0n };
    }
    case ActionType.PARTIAL_DELEVERAGE: {
      const sellAmount = amount > pos.collateralAmount ? pos.collateralAmount : amount;
      const gross = (sellAmount * pos.priceWad) / WAD;
      const proceeds = (gross * (BPS - slippageBps)) / BPS;
      const debtRepaid = proceeds > pos.debtAmount ? pos.debtAmount : proceeds;
      return {
        after: { ...pos, collateralAmount: pos.collateralAmount - sellAmount, debtAmount: pos.debtAmount - debtRepaid },
        proceedsWad: proceeds,
      };
    }
    case ActionType.SAFE_UNWIND: {
      const gross = (pos.collateralAmount * pos.priceWad) / WAD;
      const proceeds = (gross * (BPS - slippageBps)) / BPS;
      const debtRepaid = proceeds > pos.debtAmount ? pos.debtAmount : proceeds;
      return { after: { ...pos, collateralAmount: 0n, debtAmount: pos.debtAmount - debtRepaid }, proceedsWad: proceeds };
    }
  }
}

export function simulateAction(
  pos: PositionSnapshot,
  policy: PolicyBounds,
  action: ActionType,
  amount: bigint
): SimulationResult {
  const beforeStatus = classifyStatus(healthFactorWad(pos), policy.warningThresholdWad, policy.rescueThresholdWad);
  const { after, proceedsWad } = applyAction(pos, action, amount, policy.slippageLimitBps);
  const afterStatus = classifyStatus(healthFactorWad(after), policy.warningThresholdWad, policy.rescueThresholdWad);

  return {
    before: summarize(pos, policy),
    after: summarize(after, policy),
    action,
    actionLabel: ACTION_LABELS[action],
    amount: amount.toString(),
    estimatedSlippageBps: policy.slippageLimitBps.toString(),
    estimatedProceedsWad: proceedsWad.toString(),
    liquidationAvoided: beforeStatus === "critical" && afterStatus !== "critical",
    reason: "ok",
  };
}

/** Auto-picks the action the policy engine would take right now and simulates it, without executing anything. */
export function simulateAuto(user: Address, pos: PositionSnapshot, policy: PolicyBounds, reserves: Reserves): SimulationResult | { none: true; reason: string; before: PositionSummary } {
  const { decision, reason } = decide(user, pos, policy, reserves);
  if (!decision) {
    return { none: true, reason, before: summarize(pos, policy) };
  }
  return simulateAction(pos, policy, decision.action, decision.amount);
}

// ---------------------------------------------------------------------------
// Backtest: replay a price path (real recent XRP/USD history when reachable, else a
// clearly-labeled synthetic scripted scenario) against a fixed position + policy to show
// where a rescue would have fired.
// ---------------------------------------------------------------------------

export interface BacktestPoint {
  timestamp: number;
  priceWad: string;
  healthFactorWad: string;
  status: RiskStatus;
  rescueWouldTrigger: boolean;
}

export interface BacktestResult {
  source: "coingecko-xrp-usd" | "synthetic-scripted-crash";
  points: BacktestPoint[];
}

async function fetchRecentXrpPrices(days: number): Promise<{ timestamp: number; price: number }[]> {
  const url = `https://api.coingecko.com/api/v3/coins/ripple/market_chart?vs_currency=usd&days=${days}&interval=daily`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`coingecko ${res.status}`);
    const json = (await res.json()) as { prices: [number, number][] };
    return json.prices.map(([timestamp, price]) => ({ timestamp, price }));
  } finally {
    clearTimeout(timeout);
  }
}

function syntheticCrashScenario(basePrice: number): { timestamp: number; price: number }[] {
  // A stylized 14-point "grinding down then sharp crash then partial recovery" path,
  // scaled around the current reference price — used only when live data is unreachable.
  const shape = [1.0, 1.02, 0.99, 1.01, 0.97, 0.94, 0.9, 0.8, 0.62, 0.58, 0.66, 0.74, 0.8, 0.85];
  const now = Date.now();
  return shape.map((mult, i) => ({ timestamp: now - (shape.length - 1 - i) * 86_400_000, price: basePrice * mult }));
}

export async function runBacktest(
  pos: PositionSnapshot,
  policy: PolicyBounds,
  days = 14
): Promise<BacktestResult> {
  const basePrice = Number(pos.priceWad) / 1e18;
  let source: BacktestResult["source"] = "coingecko-xrp-usd";
  let series: { timestamp: number; price: number }[];
  try {
    series = await fetchRecentXrpPrices(days);
    if (series.length === 0) throw new Error("empty series");
    // Rescale live series onto the position's current reference price so the backtest is
    // relevant to *this* position's size rather than absolute XRP price levels.
    const lastPrice = series[series.length - 1].price;
    const scale = basePrice / lastPrice;
    series = series.map((p) => ({ timestamp: p.timestamp, price: p.price * scale }));
  } catch {
    source = "synthetic-scripted-crash";
    series = syntheticCrashScenario(basePrice);
  }

  const points: BacktestPoint[] = series.map(({ timestamp, price }) => {
    const priceWad = BigInt(Math.round(price * 1e18));
    const snapshot: PositionSnapshot = { ...pos, priceWad };
    const hf = healthFactorWad(snapshot);
    const status = classifyStatus(hf, policy.warningThresholdWad, policy.rescueThresholdWad);
    return {
      timestamp,
      priceWad: priceWad.toString(),
      healthFactorWad: hf.toString(),
      status,
      rescueWouldTrigger: status === "critical",
    };
  });

  return { source, points };
}
