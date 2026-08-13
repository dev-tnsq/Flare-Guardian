import { describe, expect, it } from "vitest";
import { decide, ActionType, type PolicyBounds, type Reserves } from "./policyEngine.js";
import { WAD, type PositionSnapshot } from "./rescueMath.js";

const pos: PositionSnapshot = {
  collateralAmount: 100n * WAD,
  debtAmount: 225n * WAD,
  priceWad: 3n * WAD,
  liquidationThresholdBps: 8000n,
};

const user = "0x0060F40feCb543b4028e6F38B6Dd63239Cd7A223" as const;

const basePolicy: PolicyBounds = {
  warningThresholdWad: (13n * WAD) / 10n, // 1.3
  rescueThresholdWad: (118n * WAD) / 100n, // 1.18 -- pos HF 1.0667 is below this -> critical
  maxActionSizeBps: 2500n, // 25%
  slippageLimitBps: 100n, // 1%
  emergencyFallback: ActionType.SAFE_UNWIND,
  active: true,
};

describe("decide", () => {
  it("returns null when policy is inactive", () => {
    const { decision } = decide(user, pos, { ...basePolicy, active: false }, { debtReserve: 100n * WAD, collateralReserve: 0n });
    expect(decision).toBeNull();
  });

  it("returns null when position is healthy", () => {
    const healthyPos = { ...pos, debtAmount: 100n * WAD }; // HF way above threshold
    const { decision } = decide(user, healthyPos, basePolicy, { debtReserve: 0n, collateralReserve: 0n });
    expect(decision).toBeNull();
  });

  it("prefers REPAY_DEBT when the debt reserve can cover it", () => {
    const reserves: Reserves = { debtReserve: 100n * WAD, collateralReserve: 0n };
    const { decision } = decide(user, pos, basePolicy, reserves);
    expect(decision?.action).toBe(ActionType.REPAY_DEBT);
    expect(decision?.amount).toBeGreaterThan(0n);
    expect(decision?.amount).toBeLessThanOrEqual(reserves.debtReserve);
    // capped at 25% of debt (56.25)
    expect(decision?.amount).toBeLessThanOrEqual((pos.debtAmount * basePolicy.maxActionSizeBps) / 10_000n);
  });

  it("falls back to ADD_COLLATERAL when no debt reserve but collateral reserve exists", () => {
    const reserves: Reserves = { debtReserve: 0n, collateralReserve: 50n * WAD };
    const { decision } = decide(user, pos, basePolicy, reserves);
    expect(decision?.action).toBe(ActionType.ADD_COLLATERAL);
  });

  it("falls back to PARTIAL_DELEVERAGE when no reserves at all", () => {
    const reserves: Reserves = { debtReserve: 0n, collateralReserve: 0n };
    const { decision } = decide(user, pos, basePolicy, reserves);
    expect(decision?.action).toBe(ActionType.PARTIAL_DELEVERAGE);
  });

  it("falls back to SAFE_UNWIND only when authorized and no other route works", () => {
    // Force deleverage to be capped at 0 by setting maxActionSizeBps very low is not enough
    // to zero it out entirely (bisection may still find a tiny amount within a tiny cap),
    // so instead simulate the "no viable route" case in isolation via decide() with a
    // position that has debt but ~0 collateral (nothing to sell, no reserves).
    const noCollateralPos = { ...pos, collateralAmount: 0n };
    const reserves: Reserves = { debtReserve: 0n, collateralReserve: 0n };
    const { decision } = decide(user, noCollateralPos, basePolicy, reserves);
    expect(decision?.action).toBe(ActionType.SAFE_UNWIND);
  });

  it("returns null (no viable route) when unwind is not authorized either", () => {
    const noCollateralPos = { ...pos, collateralAmount: 0n };
    const reserves: Reserves = { debtReserve: 0n, collateralReserve: 0n };
    const policy = { ...basePolicy, emergencyFallback: ActionType.REPAY_DEBT };
    const { decision, reason } = decide(user, noCollateralPos, policy, reserves);
    expect(decision).toBeNull();
    expect(reason).toContain("not authorized");
  });

  it("respects the maxActionSizeBps cap even when reserve has more available", () => {
    const reserves: Reserves = { debtReserve: 1000n * WAD, collateralReserve: 0n };
    const { decision } = decide(user, pos, basePolicy, reserves);
    const cap = (pos.debtAmount * basePolicy.maxActionSizeBps) / 10_000n;
    expect(decision?.amount).toBeLessThanOrEqual(cap);
  });
});
