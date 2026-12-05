# PerpGuard

Non-custodial perps trading agent whose first job is to keep you alive:
it trades inside risk fences the user sets (max leverage, max risk per
position, minimum distance to liquidation price, daily loss cap), refuses
orders that break a fence, and de-risks positions before liquidation —
every action verifiable on-chain.

Built for the Solana "Perps and Prediction Markets" hackathon
(submissions close 9 Dec 2026, 04:00 WIB). Execution venue for the demo:
Drift on Solana **devnet** (devnet only — no mainnet, no real funds).

## Stack

- Node 22+ / TypeScript
- `@drift-labs/sdk` + `@solana/web3.js`

## Layout

- `src/lib.ts` — shared setup (proxy, connection, agent keypair, Drift client)
- `src/gen-keypair.ts` — generate the dedicated devnet agent keypair
- `src/fund-sol.ts` — devnet SOL airdrop + balance report
- `src/market-read.ts` — Drift devnet connectivity proof (SOL-PERP oracle read)
- `src/fund-quote.ts` — devnet quote-asset faucet (Drift TokenFaucet program)
- `src/trade-proof.ts` — init Drift user, deposit, place + read back + cancel a test order
- `src/fences.ts` — the fence engine: every order passes `checkFences()`
  before signing; `evaluateGuard()` decides de-risk actions for open positions
- `src/signal.ts` — the signal engine (ported from the author's make.fun
  race engine, disclosed as pre-existing work): EMA/RSI/ATR entry signals
  with deterministic, tested decision logic
- `src/signal.test.ts` / `src/signal-demo.ts` — signal engine tests and a
  recorded demo session (`guard-log-signal.jsonl`)
- `src/fences.test.ts` — unit tests for the fence engine (`npm test`)
- `src/guard-log.ts` — append-only JSONL guard log (refusals + guard actions)
- `src/fence-demo.ts` — recorded fence-engine session (`npm run fence-demo`),
  writes decisions to `guard-log.jsonl`
- `src/guard-loop.ts` — polls open positions and runs the guard evaluator
- `src/sim-deposit-check.ts` — daily simulated-only deposit check against
  Drift devnet (`npm run sim-deposit-check`); see TRADE-PROOF.md
- `src/build-dashboard.ts` — generates the static dashboard v1
  (`dashboard/index.html`) from the guard log
- `TRADE-PROOF.md` — the venue forensic report: Drift devnet's deposit
  handler currently rejects every deposit (error 6087), proven on-chain

## Run it

```bash
npm install
npm test                  # fence-engine unit tests
npm run fence-demo        # recorded fence session -> writes guard-log.jsonl
npm run build-dashboard   # regenerate dashboard/index.html from the guard log
npm run sim-deposit-check # simulated-only deposit check against Drift devnet
```

## Docs

- `TRADE-PROOF.md` — the venue forensic report: Drift devnet's deposit
  handler currently rejects every deposit (error 6087), proven on-chain
- `docs/SELLING-PACK.md` — the full pitch: problem, evidence, and demo plan
- `MILESTONE-1.md` — what was built first, and the on-chain proof trail
- `dashboard/index.html` — static dashboard generated from the guard log
  (fences, position panel, guard decisions, explorer evidence links)

## Safety

- Devnet only. The agent keypair lives in `.keys/` (gitignored, chmod 600)
  and was generated solely for this project.
