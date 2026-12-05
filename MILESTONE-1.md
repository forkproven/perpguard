# PerpGuard — Milestone 1: Proof of Life on Drift Devnet

Date: 3 Dec 2026 (WIB). Scope: scaffold, devnet agent keypair, funding,
Drift devnet connectivity, and the first on-chain trade proof.
Status: **connectivity PROVEN with measured output; trade proof scripted and
typechecked, execution waiting on devnet SOL (one faucet step needs a browser
+ GitHub sign-in — see Blocker 1).**

## What is DONE (measured)

### 1. Project scaffold ✅
- Location: `~/workspace/hackathon-solana-perps/perpguard/`
- Node v24.22.1, TypeScript (tsx runner), `tsc --noEmit` clean.
- Dependencies (package.json): `@drift-labs/sdk` **2.156.0 (exact pin — see
  Blocker 2)**, `@solana/web3.js` 1.98.0, `global-agent` (routes all HTTP/WS
  traffic through the local proxy `127.0.0.1:18080`; direct egress is blocked
  in this environment, verified by curl).
- `.gitignore` excludes `node_modules/`, `.keys/`, `.env`, `dist/`, logs.
- Scripts: `gen-keypair`, `fund-sol`, `market-read`, `fund-quote`,
  `trade-proof`, `typecheck`.

### 2. Devnet agent keypair ✅
- Generated locally, dedicated to this project, devnet only.
- **Public key: `G7AWxHcyq4cpRnQkwaBpfgqXPobQ4V4yyZxK8PgMbW2i`**
- Stored at `.keys/agent-devnet.json`, file mode `-rw-------` (600).
  The secret was never printed to any log or this document.

### 3. Drift devnet connectivity proof ✅ (`npm run market-read`, ran twice)
- Drift program (devnet): `dRiftyHA39MWEi3m9aunc5MzRF1JYuBsbn6VPcn33UH`
- Subscription over WebSocket via proxy: OK.
- SOL-PERP market account: `8UJgxaiQx5nTrdDgph5FiahMmzduuLTLf5WmsPegYA6W`
  - name `SOL-PERP`, status `active`, contract type `perpetual`
  - margin ratio initial 500 / maintenance 400 (program units)
  - AMM base reserve 836638796679652970, quote reserve 21597414046440897095
- **Oracle (Pyth Lazer) `3m6i4RFWEDw2Ft4tFHPJtYgmpPe21k56M3FHeWYrgGBz`:
  price $89.518202, confidence $0.006225, slot 520114939** (at read time)
- Quote spot market 0: name `USDC`, mint
  `8zGuJQqwhZafTah7Uc7Z4tXRnguqkn5KLFAP8oV6PHe2`, 6 decimals.

## Blockers hit and how they were handled

### Blocker 1 — devnet SOL: RPC faucet is CLOSED cluster-wide ⛔ (needs parent)
- `connection.requestAirdrop` against `https://api.devnet.solana.com`
  returns **HTTP 410 Gone**: *"The RPC faucet is closed on this cluster.
  Request test SOL at https://faucet.solana.com"*. Same on testnet.
  Confirmed by Solana's own docs: the RPC airdrop is closed on devnet.
- Alternatives tried, all dead ends from this environment:
  Ankr devnet RPC (requires API key), BlastAPI public devnet (empty
  response), Omniatech (HTTP 521), Alchemy demo endpoint (empty),
  OnFinality public (invalid request), Helius (requires API key),
  QuickNode faucet + Solana Playground API (connection failure via proxy).
- Official route left: **https://faucet.solana.com** — its API
  (`POST /api/request`, verified by reading the site's own JS bundle)
  rejects unauthenticated calls with *"GitHub authentication is required.
  Please sign in with GitHub to use the faucet."* (HTTP 400), and the web
  flow also involves a Cloudflare captcha widget. This is a browser step,
  outside a shell agent's reach.
- **Exact action for the parent agent / user:** open
  https://faucet.solana.com in the browser where GitHub `forkproven` is
  signed in → sign in with GitHub → network `devnet`, amount **5 SOL**
  (selectable tiers 0.5 / 1 / 2.5 / 5; base limit 2 requests / 8 h) →
  wallet address `G7AWxHcyq4cpRnQkwaBpfgqXPobQ4V4yyZxK8PgMbW2i`.
  5 SOL is far more than the whole devnet demo needs (user init + deposits
  + orders cost well under 0.1 SOL in fees/rent).
- Current SOL balance: **0** (verified on-chain after all attempts).

### Blocker 2 — latest SDK (2.163.0-beta.13) is broken against its own devnet ⚠️ solved
- npm's `latest` tag installs 2.163.0-beta.13, which targets a different
  program (`vELoC1audYbSYVRXn1vPaV8Axoa9oU6BYmNGZZBDZ1P`, "Velocity"
  deployment). Against live devnet it fails twice:
  (a) default subscription decodes **all** on-chain market accounts and
      crashes (`buffer-layout` Union decode error);
  (b) even with explicit market indexes, its bundled IDL cannot decode the
      live SOL-PERP account (1560 bytes), and its bundled devnet config is
      stale (quotes a `dUSDT` mint `8FfvSRK…` while the live spot-0 mint is
      `GqmEqY…`; probe output kept in session logs).
- **Fix applied:** pin `@drift-labs/sdk` to the `stable` dist-tag
  **2.156.0**, which targets the classic Drift devnet deployment
  (`dRifty…33UH`, 30 perp markets, USDC `8zGuJ…PHe2`). All reads above were
  produced with 2.156.0. Do not upgrade the SDK without re-running
  `src/probe-markets.ts` + `market-read` first.

### Minor issues solved along the way
- Node's fetch/ws ignore proxy env vars → `global-agent` bootstrap in
  `src/lib.ts` (imported before any network code) routes everything through
  `127.0.0.1:18080`.
- TS 6 removed `moduleResolution: "node"` → tsconfig now uses
  `module: ESNext` + `moduleResolution: bundler`.
- SDK 2.156 oracle method is `getOracleDataForPerpMarket` (the beta name
  `getOraclePriceDataForPerpMarket` does not exist in stable).

## Ready to run the moment SOL lands (scripted + typechecked)

- `npm run fund-quote` — standalone quote funding: verifies the Drift
  TokenFaucet config PDA for program
  `V4v1mQiAdLz4qwckEb45WqHYceYizoib39cDBHSWfaB` + USDC mint on-chain, then
  `createAssociatedTokenAccountAndMintTo(agent, 1,000 USDC)`.
- `npm run trade-proof` — the full step-5 proof:
  1. `initializeUserAccountForDevnet(0, 'PerpGuardAgent', 0, faucet, 1,000 USDC)`
     — the SDK's canonical devnet onboarding (user stats + user account +
     faucet mint + deposit).
  2. Places **limit LONG 0.1 SOL at 50% of the live oracle price**
     (userOrderId 77) — far from market, cannot fill.
  3. Reads the user account back directly from chain
     (`program.account.user.fetch`) and prints every open order's fields.
  4. Cancels the order by `orderId` and re-reads: expects 0 open orders.
  All tx signatures are printed by the script; paste them here after the run.

## Next build steps (Milestone 2+)
1. **Fence engine** (`src/fences.ts`): pure, unit-tested guard module —
   max leverage, max risk % per position, min distance-to-liquidation,
   daily loss cap. Every order param set passes through `checkFences()`
   before signing; violations return a structured rejection (this log is a
   demo asset: "the agent refused").
2. **Signal engine port**: move the make.fun race logic (momentum signal +
   sizing + risk controls, dev-measured +$148.78 BTC 4h / +$87.29 stocks)
   into `src/signal.ts` behind the same interface the fence engine consumes.
3. **Guard loop**: poll position + oracle every N seconds; compute margin
   ratio and liquidation distance from the SDK's margin calculators;
   de-risk (reduce-only partial close) when distance < fence; write every
   intervention to an append-only guard log with tx signatures.
4. **Demo UI**: single-page dashboard — fences as sliders, live position /
   margin / liquidation distance, guard log with Solana Explorer (devnet)
   links. Then the A/B run (guard on vs off) for the submission numbers.
