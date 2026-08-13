import { createPublicClient, createWalletClient, http, getContract, type Address } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { flareTestnet } from "viem/chains";
import { config } from "../config.js";

import MockERC20Abi from "../abi/MockERC20.json" with { type: "json" };
import MockLendingPoolAbi from "../abi/MockLendingPool.json" with { type: "json" };
import PolicyRegistryAbi from "../abi/PolicyRegistry.json" with { type: "json" };
import PositionAdapterAbi from "../abi/PositionAdapter.json" with { type: "json" };
import ProofRegistryAbi from "../abi/ProofRegistry.json" with { type: "json" };
import ExecutionRouterAbi from "../abi/ExecutionRouter.json" with { type: "json" };
import FtsoPriceOracleAbi from "../abi/FtsoPriceOracle.json" with { type: "json" };

export const abis = {
  MockERC20: MockERC20Abi,
  MockLendingPool: MockLendingPoolAbi,
  PolicyRegistry: PolicyRegistryAbi,
  PositionAdapter: PositionAdapterAbi,
  ProofRegistry: ProofRegistryAbi,
  ExecutionRouter: ExecutionRouterAbi,
  FtsoPriceOracle: FtsoPriceOracleAbi,
} as const;

export const chain = { ...flareTestnet, rpcUrls: { default: { http: [config.rpcUrl] } } };

export const publicClient = createPublicClient({
  chain,
  transport: http(config.rpcUrl),
});

export const attesterAccount = privateKeyToAccount(config.attesterPrivateKey);
export const operatorAccount = privateKeyToAccount(config.operatorPrivateKey);

export const operatorWalletClient = createWalletClient({
  account: operatorAccount,
  chain,
  transport: http(config.rpcUrl),
});

export function contracts() {
  const c = config.contracts;
  return {
    lendingPool: c.lendingPool
      ? getContract({ address: c.lendingPool, abi: abis.MockLendingPool, client: { public: publicClient, wallet: operatorWalletClient } })
      : undefined,
    policyRegistry: c.policyRegistry
      ? getContract({ address: c.policyRegistry, abi: abis.PolicyRegistry, client: { public: publicClient } })
      : undefined,
    positionAdapter: c.positionAdapter
      ? getContract({ address: c.positionAdapter, abi: abis.PositionAdapter, client: { public: publicClient } })
      : undefined,
    proofRegistry: c.proofRegistry
      ? getContract({ address: c.proofRegistry, abi: abis.ProofRegistry, client: { public: publicClient } })
      : undefined,
    executionRouter: c.executionRouter
      ? getContract({ address: c.executionRouter, abi: abis.ExecutionRouter, client: { public: publicClient, wallet: operatorWalletClient } })
      : undefined,
    ftsoOracle: c.ftsoOracle
      ? getContract({ address: c.ftsoOracle, abi: abis.FtsoPriceOracle, client: { public: publicClient, wallet: operatorWalletClient } })
      : undefined,
    mockCollateral: c.mockCollateral
      ? getContract({ address: c.mockCollateral, abi: abis.MockERC20, client: { public: publicClient, wallet: operatorWalletClient } })
      : undefined,
    mockDebt: c.mockDebt
      ? getContract({ address: c.mockDebt, abi: abis.MockERC20, client: { public: publicClient, wallet: operatorWalletClient } })
      : undefined,
  };
}

export type Addr = Address;
