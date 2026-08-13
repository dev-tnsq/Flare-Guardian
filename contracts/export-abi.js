// Extracts the ABI for each Flare Guardian contract from forge's build artifacts and
// writes it as plain JSON (an array) into backend/src/abi and frontend/src/abi, so both
// apps consume the exact ABI that was compiled and tested — no hand-copied drift.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONTRACTS = [
  ["MockERC20", "MockERC20.sol"],
  ["MockLendingPool", "MockLendingPool.sol"],
  ["PolicyRegistry", "PolicyRegistry.sol"],
  ["PositionAdapter", "PositionAdapter.sol"],
  ["ProofRegistry", "ProofRegistry.sol"],
  ["ExecutionRouter", "ExecutionRouter.sol"],
  ["FtsoPriceOracle", "FtsoPriceOracle.sol"],
];

const outDirs = [
  path.join(__dirname, "..", "backend", "src", "abi"),
  path.join(__dirname, "..", "frontend", "src", "abi"),
];

for (const dir of outDirs) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

for (const [name, file] of CONTRACTS) {
  const artifactPath = path.join(__dirname, "out", file, `${name}.json`);
  const artifact = JSON.parse(readFileSync(artifactPath, "utf8"));
  const json = JSON.stringify(artifact.abi, null, 2) + "\n";
  for (const dir of outDirs) {
    writeFileSync(path.join(dir, `${name}.json`), json);
  }
  console.log(`exported ${name} (${artifact.abi.length} entries) -> backend + frontend`);
}
