import { describe, expect, it } from "vitest";
import {
  WAD,
  BPS,
  MAX_UINT256,
  healthFactorWad,
  repayAmountForTarget,
  addCollateralAmountForTarget,
  deleverageAmountForTarget,
  classifyStatus,
  type PositionSnapshot,
} from "./rescueMath.js";

// Matches the scenario in contracts/test/GuardianFlow.t.sol: 100 collateral @ $3,
// 225 debt, 80% liquidation threshold -> HF = (300*0.8)/225 = 1.0667.
const basePos: PositionSnapshot = {
  collateralAmount: 100n * WAD,
  debtAmount: 225n * WAD,
  priceWad: 3n * WAD,
  liquidationThresholdBps: 8000n,
};

describe("healthFactorWad", () => {
  it("matches the on-chain formula", () => {
    const hf = healthFactorWad(basePos);
    // 240/225 = 1.0666...
    expect(hf).toBe((300n * WAD * 8000n * WAD) / (BPS * 225n * WAD));
  });

  it("returns MAX_UINT256 for zero debt", () => {
    const hf = healthFactorWad({ ...basePos, debtAmount: 0n });
    expect(hf).toBe(MAX_UINT256);
  });
});

describe("repayAmountForTarget", () => {
  it("computes the exact debt repayment to hit target HF 1.3", () => {
    const target = (13n * WAD) / 10n; // 1.3
    const amount = repayAmountForTarget(basePos, target);
    const newDebt = basePos.debtAmount - amount;
    const hfAfter = healthFactorWad({ ...basePos, debtAmount: newDebt });
    // allow tiny integer-rounding slack
    expect(hfAfter).toBeGreaterThanOrEqual(target - 2n);
  });

  it("returns 0 if already above target", () => {
    const amount = repayAmountForTarget(basePos, WAD); // target 1.0, already at 1.0667
    expect(amount).toBe(0n);
  });
});

describe("addCollateralAmountForTarget", () => {
  it("computes the exact top-up to hit target HF 1.3", () => {
    const target = (13n * WAD) / 10n;
    const amount = addCollateralAmountForTarget(basePos, target);
    const newCollateral = basePos.collateralAmount + amount;
    const hfAfter = healthFactorWad({ ...basePos, collateralAmount: newCollateral });
    expect(hfAfter).toBeGreaterThanOrEqual(target - 2n);
  });
});

describe("deleverageAmountForTarget", () => {
  it("matches the hand-derived solution for 1% slippage / target 1.3", () => {
    // Hand solution: C ≈ 35.93 (see backend design notes / PR description).
    const target = (13n * WAD) / 10n;
    const amount = deleverageAmountForTarget(basePos, target, 100n); // 1% slippage
    const asFloat = Number(amount) / 1e18;
    expect(asFloat).toBeGreaterThan(35.5);
    expect(asFloat).toBeLessThan(36.5);
  });

  it("result actually reaches the target when applied", () => {
    const target = (13n * WAD) / 10n;
    const slippageBps = 100n;
    const amount = deleverageAmountForTarget(basePos, target, slippageBps);

    const grossValue = (amount * basePos.priceWad) / WAD;
    const proceeds = (grossValue * (BPS - slippageBps)) / BPS;
    const newDebt = basePos.debtAmount - proceeds;
    const newCollateral = basePos.collateralAmount - amount;
    const hfAfter = healthFactorWad({ ...basePos, debtAmount: newDebt, collateralAmount: newCollateral });

    expect(hfAfter).toBeGreaterThanOrEqual(target - (target / 100000n)); // within 0.001%
  });

  it("returns 0 when already at/above target", () => {
    const amount = deleverageAmountForTarget(basePos, WAD, 100n);
    expect(amount).toBe(0n);
  });

  it("falls back to selling everything when severe slippage makes target unreachable", () => {
    const target = (13n * WAD) / 10n;
    const amount = deleverageAmountForTarget(basePos, target, 9000n); // 90% slippage
    expect(amount).toBe(basePos.collateralAmount);
  });
});

describe("classifyStatus", () => {
  const warning = (13n * WAD) / 10n;
  const rescue = (118n * WAD) / 100n;

  it("classifies healthy / warning / critical / no-debt", () => {
    expect(classifyStatus(2n * WAD, warning, rescue)).toBe("healthy");
    expect(classifyStatus((125n * WAD) / 100n, warning, rescue)).toBe("warning");
    expect(classifyStatus((11n * WAD) / 10n, warning, rescue)).toBe("critical");
    expect(classifyStatus(MAX_UINT256, warning, rescue)).toBe("no-debt");
  });
});
