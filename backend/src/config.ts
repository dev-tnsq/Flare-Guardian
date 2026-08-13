import "dotenv/config";
import { z } from "zod";
import type { Address, Hex } from "viem";

// Empty-string env vars (unset placeholders in .env, e.g. `MOCK_COLLATERAL_ADDRESS=`)
// should behave like "not set" rather than failing the regex.
const emptyToUndefined = (v: unknown) => (v === "" ? undefined : v);

const addressSchema = z.preprocess(emptyToUndefined, z.string().regex(/^0x[a-fA-F0-9]{40}$/).optional());

const hexSchema = z.preprocess(emptyToUndefined, z.string().regex(/^0x[a-fA-F0-9]+$/).optional());

const envSchema = z.object({
  PORT: z.coerce.number().default(8787),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),

  COSTON2_RPC_URL: z.string().default("https://coston2-api.flare.network/ext/C/rpc"),
  CHAIN_ID: z.coerce.number().default(114),

  // Signs RescueDecision payloads only — never submits transactions, never needs gas.
  // Stands in for the TEE enclave's attested signing key.
  ATTESTER_PRIVATE_KEY: z.string().regex(/^0x[a-fA-F0-9]{64}$/),

  // Pays gas: relays executeRescue() transactions, and (demo-only) drives the
  // FtsoPriceOracle demo-override + faucet minting convenience endpoints.
  OPERATOR_PRIVATE_KEY: z.string().regex(/^0x[a-fA-F0-9]{64}$/),

  MOCK_COLLATERAL_ADDRESS: addressSchema,
  MOCK_DEBT_ADDRESS: addressSchema,
  LENDING_POOL_ADDRESS: addressSchema,
  POLICY_REGISTRY_ADDRESS: addressSchema,
  POSITION_ADAPTER_ADDRESS: addressSchema,
  PROOF_REGISTRY_ADDRESS: addressSchema,
  EXECUTION_ROUTER_ADDRESS: addressSchema,
  FTSO_ORACLE_ADDRESS: addressSchema,
  MARKET_KEY: hexSchema,

  WATCH_INTERVAL_MS: z.coerce.number().default(15_000),
  DATA_FILE: z.string().default("./data/state.json"),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid backend environment configuration:");
  console.error(parsed.error.format());
  process.exit(1);
}

const env = parsed.data;

export const config = {
  port: env.PORT,
  corsOrigin: env.CORS_ORIGIN,
  rpcUrl: env.COSTON2_RPC_URL,
  chainId: env.CHAIN_ID,
  attesterPrivateKey: env.ATTESTER_PRIVATE_KEY as Hex,
  operatorPrivateKey: env.OPERATOR_PRIVATE_KEY as Hex,
  watchIntervalMs: env.WATCH_INTERVAL_MS,
  dataFile: env.DATA_FILE,
  contracts: {
    mockCollateral: env.MOCK_COLLATERAL_ADDRESS as Address | undefined,
    mockDebt: env.MOCK_DEBT_ADDRESS as Address | undefined,
    lendingPool: env.LENDING_POOL_ADDRESS as Address | undefined,
    policyRegistry: env.POLICY_REGISTRY_ADDRESS as Address | undefined,
    positionAdapter: env.POSITION_ADAPTER_ADDRESS as Address | undefined,
    proofRegistry: env.PROOF_REGISTRY_ADDRESS as Address | undefined,
    executionRouter: env.EXECUTION_ROUTER_ADDRESS as Address | undefined,
    ftsoOracle: env.FTSO_ORACLE_ADDRESS as Address | undefined,
    marketKey: env.MARKET_KEY as Hex | undefined,
  },
};

export function isDeployed(): boolean {
  const c = config.contracts;
  return Boolean(
    c.lendingPool && c.policyRegistry && c.positionAdapter && c.proofRegistry && c.executionRouter && c.marketKey
  );
}

export interface DeployedContracts {
  mockCollateral: Address;
  mockDebt: Address;
  lendingPool: Address;
  policyRegistry: Address;
  positionAdapter: Address;
  proofRegistry: Address;
  executionRouter: Address;
  ftsoOracle: Address;
  marketKey: Hex;
}

export function requireDeployed(): DeployedContracts {
  if (!isDeployed()) {
    throw new Error(
      "Contracts not deployed yet — fill in backend/.env with addresses from `forge script script/Deploy.s.sol` output."
    );
  }
  return config.contracts as DeployedContracts;
}
