// After `forge script script/Deploy.s.sol:Deploy --broadcast`, reads the broadcast
// artifact and writes every deployed address into backend/.env and frontend/.env.local
// automatically — no manual copy-pasting, no mismatched addresses between the two apps.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CHAIN_ID = 114;
const broadcastPath = path.join(__dirname, "broadcast", "Deploy.s.sol", String(CHAIN_ID), "run-latest.json");

if (!existsSync(broadcastPath)) {
  console.error(`No broadcast artifact found at ${broadcastPath}. Run the deploy script with --broadcast first.`);
  process.exit(1);
}

const broadcast = JSON.parse(readFileSync(broadcastPath, "utf8"));

const byName = {};
for (const tx of broadcast.transactions) {
  if (tx.transactionType === "CREATE" && tx.contractName) {
    byName[tx.contractName] = tx.contractAddress;
  }
}

const required = [
  "MockERC20", // ambiguous (two are deployed: collateral + debt) — handled specially below
  "MockLendingPool",
  "PolicyRegistry",
  "PositionAdapter",
  "ProofRegistry",
  "ExecutionRouter",
  "FtsoPriceOracle",
];

// Two MockERC20s are deployed (collateral, then debt) in that order in Deploy.s.sol.
const mockErc20Addresses = broadcast.transactions
  .filter((tx) => tx.transactionType === "CREATE" && tx.contractName === "MockERC20")
  .map((tx) => tx.contractAddress);

const addresses = {
  MOCK_COLLATERAL_ADDRESS: mockErc20Addresses[0],
  MOCK_DEBT_ADDRESS: mockErc20Addresses[1],
  LENDING_POOL_ADDRESS: byName.MockLendingPool,
  POLICY_REGISTRY_ADDRESS: byName.PolicyRegistry,
  POSITION_ADAPTER_ADDRESS: byName.PositionAdapter,
  PROOF_REGISTRY_ADDRESS: byName.ProofRegistry,
  EXECUTION_ROUTER_ADDRESS: byName.ExecutionRouter,
  FTSO_ORACLE_ADDRESS: byName.FtsoPriceOracle,
};

const marketKey = "0x8550a5f67a9fa2a13fe4be3c5086dd5db7f37a2a9052b4ee8a175a3e67d881e5";

const missing = Object.entries(addresses).filter(([, v]) => !v);
if (missing.length) {
  console.error("Missing addresses for:", missing.map(([k]) => k).join(", "));
  process.exit(1);
}

function patchEnvFile(filePath, prefix) {
  let content = existsSync(filePath) ? readFileSync(filePath, "utf8") : "";
  for (const [key, value] of Object.entries(addresses)) {
    const envKey = `${prefix}${key}`;
    const line = `${envKey}=${value}`;
    const re = new RegExp(`^${envKey}=.*$`, "m");
    content = re.test(content) ? content.replace(re, line) : content + `\n${line}`;
  }
  const marketKeyName = `${prefix}MARKET_KEY`;
  const marketLine = `${marketKeyName}=${marketKey}`;
  const marketRe = new RegExp(`^${marketKeyName}=.*$`, "m");
  content = marketRe.test(content) ? content.replace(marketRe, marketLine) : content + `\n${marketLine}`;
  writeFileSync(filePath, content);
  console.log(`Updated ${filePath}`);
}

patchEnvFile(path.join(__dirname, "..", "backend", ".env"), "");
patchEnvFile(path.join(__dirname, "..", "frontend", ".env.local"), "NEXT_PUBLIC_");

console.log("\nDeployed addresses:");
for (const [k, v] of Object.entries(addresses)) console.log(`  ${k}: ${v}`);
console.log(`  MARKET_KEY: ${marketKey}`);
