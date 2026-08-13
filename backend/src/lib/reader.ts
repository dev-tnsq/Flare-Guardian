import type { Address } from "viem";
import { abis, publicClient } from "./chain.js";
import { requireDeployed } from "../config.js";
import type { PositionSnapshot } from "./rescueMath.js";
import { ActionType, type PolicyBounds, type Reserves } from "./policyEngine.js";

export async function getPosition(user: Address): Promise<PositionSnapshot> {
  const c = requireDeployed();
  const pos = (await publicClient.readContract({
    address: c.positionAdapter,
    abi: abis.PositionAdapter,
    functionName: "getPosition",
    args: [c.marketKey, user],
  })) as {
    collateralAmount: bigint;
    debtAmount: bigint;
    collateralPriceWad: bigint;
    liquidationThresholdBps: bigint;
  };

  return {
    collateralAmount: pos.collateralAmount,
    debtAmount: pos.debtAmount,
    priceWad: pos.collateralPriceWad,
    liquidationThresholdBps: pos.liquidationThresholdBps,
  };
}

export async function getPolicy(user: Address): Promise<PolicyBounds> {
  const c = requireDeployed();
  const p = (await publicClient.readContract({
    address: c.policyRegistry,
    abi: abis.PolicyRegistry,
    functionName: "getPolicy",
    args: [user],
  })) as {
    warningThresholdWad: bigint;
    rescueThresholdWad: bigint;
    maxActionSizeBps: number;
    slippageLimitBps: number;
    emergencyFallback: number;
    active: boolean;
  };

  return {
    warningThresholdWad: p.warningThresholdWad,
    rescueThresholdWad: p.rescueThresholdWad,
    maxActionSizeBps: BigInt(p.maxActionSizeBps),
    slippageLimitBps: BigInt(p.slippageLimitBps),
    emergencyFallback: p.emergencyFallback as ActionType,
    active: p.active,
  };
}

export async function getReserves(user: Address): Promise<Reserves> {
  const c = requireDeployed();
  const [debtReserve, collateralReserve] = (await publicClient.readContract({
    address: c.lendingPool,
    abi: abis.MockLendingPool,
    functionName: "reserves",
    args: [user],
  })) as [bigint, bigint];

  return { debtReserve, collateralReserve };
}
