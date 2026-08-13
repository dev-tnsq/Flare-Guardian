import express from "express";
import cors from "cors";
import { config, isDeployed } from "./config.js";
import { initStore } from "./lib/store.js";
import { startWatcher } from "./lib/watcher.js";
import { api } from "./routes/api.js";
import { attesterAccount, operatorAccount } from "./lib/chain.js";

async function main() {
  await initStore();

  const app = express();
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json());

  app.use("/api", api);

  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(err);
    res.status(err?.status ?? 500).json({ error: err?.message ?? "internal error" });
  });

  app.listen(config.port, () => {
    console.log(`Flare Guardian backend listening on :${config.port}`);
    console.log(`  deployed:  ${isDeployed()}`);
    console.log(`  attester:  ${attesterAccount.address}`);
    console.log(`  operator:  ${operatorAccount.address}`);
  });

  startWatcher();
}

main().catch((err) => {
  console.error("fatal:", err);
  process.exit(1);
});
