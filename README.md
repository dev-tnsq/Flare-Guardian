# Flare Guardian

**Private rescue before public wreckage.**

Flare Guardian is a confidential risk automation layer for Flare DeFi. It monitors a user's
collateral position, evaluates a private rescue policy inside a TEE-aligned execution path,
and dispatches a pre-authorized rescue action — repay debt, top up collateral, partially
deleverage, or safely unwind — before liquidation happens.

Built for the **Flare Summer Signal Hackathon**, Confidential Compute Apps track.

---

## Why this exists

XRP holders can now mint FXRP, deposit into vaults, and borrow against collateral on Flare.
That's more capital efficiency, but also more liquidation risk for users who can't watch
their positions 24/7. Most liquidation infrastructure today optimizes for the extractor
(the liquidator/keeper). Flare Guardian optimizes for the user — it's the safety layer that
acts *for* the position owner, before a liquidator ever gets the chance.

> **This isn't a hypothetical risk.** A [Bank of Canada study](https://www.bankofcanada.ca/2026/04/staff-analytical-paper-2026-13/)
> of Aave V3 — DeFi's largest lending protocol — found liquidation waves topping **$250M in a
> single event**, with risk concentrated in just four collateral tokens. And the exposure is
> growing: Flare's own roadmap targets
> [up to 5 billion XRP flowing into DeFi](https://flare.network/news/xrpfis-next-phase) over
> the next six months.

## Sources & research

Flare Guardian's problem statement and architecture are grounded in Flare's own published
roadmap and independent third-party research, not assumptions.

> **[Bank of Canada — "DeFi Lending: Returns, Leverage, and Liquidation Risk"](https://www.bankofcanada.ca/2026/04/staff-analytical-paper-2026-13/)** *(Apr 2026)*
> Transaction-level study of Aave V3. Four tokens account for 90% of liquidated value; the
> largest single liquidation wave topped $250M. The empirical backbone of the problem
> statement above.

> **[Flare — "XRPFi's next phase"](https://flare.network/news/xrpfis-next-phase)**
> Flare's six-month plan — Kinetic lending, Enosys CDPs, Firelight staking — targeting up to
> 5 billion XRP into DeFi. The growth curve that makes liquidation protection more urgent,
> not less.

> **[Flare Confidential Compute](https://dev.flare.network/)** — see also the [Songbird activation vote coverage](https://news.bitcoin.com/flare-targets-xrpl-expansion-with-july-6-vote-on-songbird-confidential-compute-rollout/) *(Jul 2026)*
> TEE-based verifiable confidential computation on Flare. Backs the architecture in "What's
> real vs. what's mocked" below — FCC is still finishing rollout, which is exactly why this
> build uses a documented attester-key stand-in instead of claiming full FCC integration.

> **[Flare Smart Accounts](https://dev.flare.network/smart-accounts/overview)**
> Lets XRPL users act on Flare without holding FLR — each XRPL address gets its own smart
> account. Referenced in the roadmap below for one-click rescue authorization directly from
> an XRPL wallet.

> **[Flare FIP.16](https://proposals.flare.network/FIP/FIP_16.html)**
> Flare's own governance proposal for protocol-owned block building that captures
> "network-positive MEV" — lending liquidations, arbitrage, JIT liquidity — as protocol
> revenue. Flare Guardian sits on that exact same rail, protecting the users on the other
> side of that liquidation flow instead of extracting from them.

## How it works

```
User defines a policy          "If health factor < 1.18, repay 20% debt from reserves"
        │
        ▼
Watcher (backend)               polls FTSOv2 price + on-chain position every ~15s
        │  crosses rescue threshold
        ▼
TEE-mock policy engine          privately sizes the smallest safe action, signs a decision
        │  EIP-712 signature
        ▼
ExecutionRouter (on-chain)      verifies the signature + re-checks policy bounds, dispatches
        │
        ▼
MockLendingPool                 executes the rescue against the user's own locked funds
        │
        ▼
ProofRegistry (on-chain)        logs decision id, action, health factor before/after, signer
```

The user never has to watch the market. The guardian can only ever move funds the user
pre-committed to a rescue reserve, or rebalance collateral already locked in their own
position — never anything else in their wallet.

## What's real vs. what's a hackathon-safe stand-in

Flare's FCC (Confidential Compute) docs are explicit that FCC is still finishing rollout —
a community vote to activate it on Songbird was live as recently as July 2026. Per the
project's own tech-scoping guidance, the MVP is built as a **credible working prototype
aligned to FCC's architecture**, not a claim of full production FCC integration:

| Piece | Status |
|---|---|
| FTSOv2 XRP/USD price feed | **Real** — reads live from Flare's on-chain `FtsoV2Interface` on Coston2 |
| Coston2 deployment (PolicyRegistry, ExecutionRouter, ProofRegistry, MockLendingPool) | **Real** — deployed contracts, real transactions |
| EIP-712 signed decisions + on-chain signature verification | **Real** — `ExecutionRouter` only executes a decision that recovers to a registered attester key |
| TEE / Confidential Compute enclave | **Mocked** — the "attester" is a dedicated key held by a backend process (`backend/src/lib/policyEngine.ts`), architected so the signing step is the only thing that changes when FCC is available |
| Lending market (FXRP/USDx) | **Mocked** — a purpose-built `MockLendingPool`, scoped to one collateral type and one market per the hackathon-safe-scope guidance, instead of integrating a live protocol like Kinetic Market |
| Backtest price history | **Real when reachable** — pulls recent XRP/USD daily closes from CoinGecko; falls back to a clearly-labeled synthetic scripted scenario if unreachable |

Nothing here is presented as more real than it is — the UI labels demo/illustrative data
explicitly (see the landing page's trust section).

## Live on Coston2

The full stack is deployed and has run a real end-to-end rescue on-chain — a scripted
30% price crash pushed a test position from HF 1.20 into critical (0.84), and the watcher
autonomously repaid debt in two policy-bounded steps to bring it back to a healthy 1.30,
entirely via signed, on-chain-verified transactions.

| Contract | Address |
|---|---|
| MockLendingPool | [`0x248Dcf...a072b`](https://coston2-explorer.flare.network/address/0x248Dcf3603928E575c302A7eCf4C0B5c15Ca072b) |
| PolicyRegistry | [`0x3201E0...52Aa1`](https://coston2-explorer.flare.network/address/0x3201E0e521A5B9204CAEa97737821FF5BDF52Aa1) |
| PositionAdapter | [`0x84a271...b9879`](https://coston2-explorer.flare.network/address/0x84a2715fa6A9Fe6A15FAFc8094e3cb9fe09b9879) |
| ProofRegistry | [`0xF86A73...e47Eb`](https://coston2-explorer.flare.network/address/0xF86A737B1D27Ca48564a7DDE2aD55A48A4Ce47Eb) |
| ExecutionRouter | [`0x41Ed21...416F4`](https://coston2-explorer.flare.network/address/0x41Ed21266c6589F3c728BBbE6b409488AEE416F4) |
| FtsoPriceOracle | [`0xfBeF36...3284c0`](https://coston2-explorer.flare.network/address/0xfBeF36180dEA698502330efA0268e949cD3284c0) |
| MockERC20 (mFXRP) | [`0xf48D32...4f4C9`](https://coston2-explorer.flare.network/address/0xf48D3249d4e5d6e004Ab21Ac626EbF462B34f4C9) |
| MockERC20 (mUSDx) | [`0xe90a0c...8e126d`](https://coston2-explorer.flare.network/address/0xe90a0c047D834B1041862F500FC0D1aC6F8E126d) |

## Repository layout

```
contracts/   Solidity (Foundry) — PolicyRegistry, PositionAdapter, MockLendingPool,
             ExecutionRouter, ProofRegistry, FtsoPriceOracle, MockERC20
backend/     Node.js/TypeScript — watcher, TEE-mock policy engine, simulation/backtest
             engine, REST + SSE API
frontend/    Next.js — marketing site + functional dashboard (wagmi/viem, Tailwind, Recharts)
```

## Quickstart

### 1. Contracts

```bash
cd contracts
forge test                              # 18 tests, all passing
# fund the deployer address printed below via https://faucet.flare.network/ (Coston2)
forge script script/Deploy.s.sol:Deploy --rpc-url coston2 --broadcast
node sync-env.js                        # writes deployed addresses into backend/.env and frontend/.env.local
```

### 2. Backend

```bash
cd backend
npm install
npm run dev          # watcher + policy engine + API on :8787
npm test             # 18 unit tests (rescue math, decision logic)
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev           # dashboard on :3000
```

Open `http://localhost:3000` for the landing page, `/dashboard` for the working app.

### 4. Scripted demo (optional, for reliable live demos)

```bash
cd backend
npm run demo:scenario
```

Deposits collateral, borrows, funds a rescue reserve, creates a policy, then triggers a
scripted price crash via the oracle's demo override and polls until the watcher rescues the
position — end to end, without depending on real market volatility during a demo.


## Roadmap beyond the hackathon

- Swap the TEE-mock attester for a native Flare Confidential Compute extension once FCC is
  generally available — `ExecutionRouter` already only depends on a verified signature, so
  nothing downstream changes.
- Real protocol adapters (e.g. Kinetic Market) implementing `IPositionSource`, registered
  alongside the mock market in `PositionAdapter` — no changes needed upstream.
- One-click rescue via Flare Smart Accounts.
- Cross-chain rescue routes via Protocol Managed Wallets.
- Institutional policy controls for custodians and treasury managers.
