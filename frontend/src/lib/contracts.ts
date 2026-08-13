import type { Address, Hex } from "viem";

import MockERC20Abi from "@/abi/MockERC20.json";
import MockLendingPoolAbi from "@/abi/MockLendingPool.json";
import PolicyRegistryAbi from "@/abi/PolicyRegistry.json";
import PositionAdapterAbi from "@/abi/PositionAdapter.json";
import ProofRegistryAbi from "@/abi/ProofRegistry.json";
import ExecutionRouterAbi from "@/abi/ExecutionRouter.json";
import FtsoPriceOracleAbi from "@/abi/FtsoPriceOracle.json";

export const abis = {
  MockERC20: MockERC20Abi,
  MockLendingPool: MockLendingPoolAbi,
  PolicyRegistry: PolicyRegistryAbi,
  PositionAdapter: PositionAdapterAbi,
  ProofRegistry: ProofRegistryAbi,
  ExecutionRouter: ExecutionRouterAbi,
  FtsoPriceOracle: FtsoPriceOracleAbi,
} as const;

function addr(v: string | undefined): Address | undefined {
  return v && /^0x[a-fA-F0-9]{40}$/.test(v) ? (v as Address) : undefined;
}

export const contractAddresses = {
  mockCollateral: addr(process.env.NEXT_PUBLIC_MOCK_COLLATERAL_ADDRESS),
  mockDebt: addr(process.env.NEXT_PUBLIC_MOCK_DEBT_ADDRESS),
  lendingPool: addr(process.env.NEXT_PUBLIC_LENDING_POOL_ADDRESS),
  policyRegistry: addr(process.env.NEXT_PUBLIC_POLICY_REGISTRY_ADDRESS),
  positionAdapter: addr(process.env.NEXT_PUBLIC_POSITION_ADAPTER_ADDRESS),
  proofRegistry: addr(process.env.NEXT_PUBLIC_PROOF_REGISTRY_ADDRESS),
  executionRouter: addr(process.env.NEXT_PUBLIC_EXECUTION_ROUTER_ADDRESS),
  ftsoOracle: addr(process.env.NEXT_PUBLIC_FTSO_ORACLE_ADDRESS),
};

export const marketKey = (process.env.NEXT_PUBLIC_MARKET_KEY as Hex | undefined) ?? undefined;

export function isDeployed(): boolean {
  return Boolean(
    contractAddresses.lendingPool &&
      contractAddresses.policyRegistry &&
      contractAddresses.positionAdapter &&
      contractAddresses.proofRegistry &&
      contractAddresses.executionRouter &&
      marketKey
  );
}

export const explorerBaseUrl = "https://coston2-explorer.flare.network";
export const faucetUrl = "https://faucet.flare.network/";
