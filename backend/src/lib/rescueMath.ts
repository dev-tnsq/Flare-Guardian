/**
 * Pure, side-effect-free health-factor and rescue-sizing math shared by the watcher,
 * the TEE-mock policy engine, and the simulation/backtest engine. Everything is BigInt
 * to exactly match the on-chain fixed-point (WAD = 1e18, BPS = 1e4) arithmetic in
 * MockLendingPool.sol / GuardianTypes.sol — never use floating point here, it would
 * silently diverge from what the contracts actually compute.
 */

export const WAD = 10n ** 18n;
export const BPS = 10_000n;
export const MAX_UINT256 = (1n << 256n) - 1n;

export interface PositionSnapshot {
  collateralAmount: bigint; // 18dp
  debtAmount: bigint; // 18dp
  priceWad: bigint; // price of 1 collateral token in debt terms, 18dp
  liquidationThresholdBps: bigint; // e.g. 8000n
}

export function collateralValueWad(pos: PositionSnapshot): bigint {
  return (pos.collateralAmount * pos.priceWad) / WAD;
}

export function healthFactorWad(pos: PositionSnapshot): bigint {
  if (pos.debtAmount === 0n) return MAX_UINT256;
  const cv = collateralValueWad(pos);
  return (cv * pos.liquidationThresholdBps * WAD) / (BPS * pos.debtAmount);
}

export function ltvBps(pos: PositionSnapshot): bigint {
  const cv = collateralValueWad(pos);
  if (cv === 0n) return 0n;
  return (pos.debtAmount * BPS) / cv;
}

/** Debt (in debt-token units) to repay so health factor reaches `targetHfWad`. Clamped to [0, debt]. */
export function repayAmountForTarget(pos: PositionSnapshot, targetHfWad: bigint): bigint {
  if (pos.debtAmount === 0n || targetHfWad === 0n) return 0n;
  const cv = collateralValueWad(pos);
  const requiredDebt = (cv * pos.liquidationThresholdBps * WAD) / (BPS * targetHfWad);
  if (requiredDebt >= pos.debtAmount) return 0n; // already at/above target
  const amount = pos.debtAmount - requiredDebt;
  return amount > pos.debtAmount ? pos.debtAmount : amount;
}

/** Extra collateral (token units) to add so health factor reaches `targetHfWad`. Clamped to >= 0. */
export function addCollateralAmountForTarget(pos: PositionSnapshot, targetHfWad: bigint): bigint {
  if (pos.debtAmount === 0n) return 0n;
  const requiredCollateralValue = (targetHfWad * pos.debtAmount * BPS) / (pos.liquidationThresholdBps * WAD);
  const requiredCollateralAmount = (requiredCollateralValue * WAD) / pos.priceWad;
  if (requiredCollateralAmount <= pos.collateralAmount) return 0n;
  return requiredCollateralAmount - pos.collateralAmount;
}

/**
 * Collateral (token units) to sell so health factor reaches `targetHfWad`, accounting for
 * `slippageBps` execution slippage on the sale. Selling collateral moves both the
 * numerator (less collateral) and denominator (less debt) of the health factor at once,
 * so instead of a closed-form solve (easy to get a sign wrong on, and this sizes a
 * fund-moving action) this does an integer bisection over the exact same fixed-point
 * formula MockLendingPool.sol uses — correctness only depends on that shared formula,
 * not on hand-derived algebra.
 *
 * Returns 0 if already at/above target, or if selling collateral can never help (only
 * possible when slippage is severe enough that the risk-adjusted collateral given up
 * exceeds the debt-token value gained, i.e. very high slippageBps relative to the
 * liquidation threshold).
 */
export function deleverageAmountForTarget(pos: PositionSnapshot, targetHfWad: bigint, slippageBps: bigint): bigint {
  if (pos.debtAmount === 0n || pos.collateralAmount === 0n) return 0n;

  const hfAfterSelling = (collateralSold: bigint): bigint => {
    const grossValue = (collateralSold * pos.priceWad) / WAD;
    const proceeds = (grossValue * (BPS - slippageBps)) / BPS;
    const newDebt = proceeds >= pos.debtAmount ? 0n : pos.debtAmount - proceeds;
    const newCollateral = pos.collateralAmount - collateralSold;
    if (newDebt === 0n) return MAX_UINT256;
    const newCollateralValue = (newCollateral * pos.priceWad) / WAD;
    return (newCollateralValue * pos.liquidationThresholdBps * WAD) / (BPS * newDebt);
  };

  if (hfAfterSelling(0n) >= targetHfWad) return 0n; // already at/above target
  if (hfAfterSelling(pos.collateralAmount) < targetHfWad) {
    // Selling doesn't help enough even at 100% (either slippage too severe, or debt
    // never fully clears). Best effort: sell everything and let the caller fall back
    // to another action / the emergency route for the shortfall.
    return pos.collateralAmount;
  }

  let lo = 0n;
  let hi = pos.collateralAmount;
  for (let i = 0; i < 128 && lo < hi; i++) {
    const mid = (lo + hi) / 2n;
    if (hfAfterSelling(mid) >= targetHfWad) {
      hi = mid;
    } else {
      lo = mid + 1n;
    }
  }
  return hi;
}

export function applyBpsCap(amount: bigint, base: bigint, maxBps: bigint): bigint {
  const cap = (base * maxBps) / BPS;
  return amount > cap ? cap : amount;
}

export type RiskStatus = "healthy" | "warning" | "critical" | "no-debt";

export function classifyStatus(hf: bigint, warningWad: bigint, rescueWad: bigint): RiskStatus {
  if (hf === MAX_UINT256) return "no-debt";
  if (hf < rescueWad) return "critical";
  if (hf < warningWad) return "warning";
  return "healthy";
}
