# Deploying Flare Guardian to Coston2

## 1. Fund the deployer

A burner deployer key was generated locally for this build (via `cast wallet new` — never
used anywhere else, never holds real funds):

```
Address: 0x110b6b066212de50D3B6104479fd9599595Ef9a8
```

Fund it with C2FLR at **https://faucet.flare.network/** (select the **C2FLR** / Coston2
option, paste the address above, solve the reCAPTCHA — this step needs a human, it can't be
scripted). ~5-10 C2FLR is more than enough for the whole deploy + a full demo run.

Check the balance any time:

```bash
cast balance 0x110b6b066212de50D3B6104479fd9599595Ef9a8 --rpc-url https://coston2-api.flare.network/ext/C/rpc
```

## 2. Deploy

```bash
cd contracts
forge test                                                    # sanity check first
forge script script/Deploy.s.sol:Deploy --rpc-url coston2 --broadcast -vvvv
```

This deploys, in order: two `MockERC20`s (collateral `mFXRP`, debt `mUSDx`),
`MockLendingPool`, `PolicyRegistry`, `PositionAdapter`, `ProofRegistry`, `ExecutionRouter`,
`FtsoPriceOracle` — then wires them together (sets the guardian, registers the market, points
the pool at the oracle, seeds pool liquidity) and does a best-effort real FTSOv2 read to seed
the starting price.

## 3. Sync addresses into both apps

```bash
node sync-env.js
```

Reads `broadcast/Deploy.s.sol/114/run-latest.json` and writes every address into
`backend/.env` and `frontend/.env.local` automatically.

## 4. Verify

```bash
cd ../backend && npm run dev     # should log "deployed: true"
cd ../frontend && npm run dev    # dashboard should stop showing the "not deployed" banner
```

Optionally run the scripted end-to-end demo (`npm run demo:scenario` in `backend/`) to prove
the full watch → evaluate → sign → execute → prove loop against the live deployment.

## Notes

- `ATTESTER_PRIVATE_KEY` in `backend/.env` must match `TEE_ATTESTER_ADDRESS` in
  `contracts/.env` (the deploy script calls `ExecutionRouter.setAttester()` with that
  address) — both are already set to a matching generated keypair.
- Redeploying (running the script again) creates a *new* set of contracts. Re-run
  `node sync-env.js` afterwards to pick up the new addresses everywhere.
