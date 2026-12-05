# PerpGuard — Trade Proof Attempt & Deposit Blocker: Final Diagnosis

Date: 4 Dec 2026 (WIB). Scope: Milestone 1 trade proof on Drift **devnet**
(program `dRiftyHA39MWEi3m9aunc5MzRF1JYuBsbn6VPcn33UH`), SDK pinned
**2.156.0**, agent `G7AWxHcyq4cpRnQkwaBpfgqXPobQ4V4yyZxK8PgMbW2i`.
Devnet only; no mainnet funds exist or were touched.

## Verdict

**The deposit blocker is a program-side regression in the Drift devnet
deployment itself — not a client/SDK composition error.** Since a program
upgrade between slot ≈457M and ≈465M, `handle_deposit` reverts with
`6087 SpotMarketNotFound` for **every** deposit, **every** spot market, and
**every** client composition tried — including deposits from independent
third-party users found in the vault account's on-chain history. A deposit
at slot 457,222,985 succeeded; deposits at slots 465,516,700 and
465,517,231 fail with the identical error at the identical source location
(`programs/drift/src/instructions/user.rs:694`). Our own composition was
verified correct at every layer (below). The trade proof is therefore
blocked at the collateral step by the venue, not by our code.

## What DID land on-chain (split flow — all confirmed)

| Step | Result | Tx signature |
|---|---|---|
| Initialize user stats + user account (sub 0, "PerpGuardAgent") | ✅ landed | `2N3Wvc163MrfVTZtdVpaseod3ti2QRGAKwkfz7yZMkV586ULs3JrHDkwL78GNAzYqBU2sh5LZzc94W87JbojKXRk` |
| TokenFaucet mint 1,000 USDC to agent ATA `576rLdaEQvs4YBHMam5wJhiwUXKKoSMW7rLJk2A3aTmY` | ✅ landed, ATA balance 1,000,000,000 | `5YWDuvRsjqRy8dUZWVMaEfK36gK1r9gZk2T7smazeTjAuUkQdSzjeAwjWQ6Tjx9zgmoBPxr1oWkHjb56Je42SRcf` |
| Wrap 0.2 SOL → wSOL ATA `CBe69UCEyTTYx3TLhiLcYKdMwjZSA28fZUndaGmQjnYR` (for the spot-1 probe) | ✅ landed | `3zDxXv8HkR2Du2Ypac4uW5yx9SDY8UXwjgZwrb6qX3KMiW1KdmY55CM8h9nZxsksmqFMdawPL1iK2xjzLVw8nRNf` |
| Deposit 1,000 USDC (spot 0), sent with `skipPreflight` to bypass client-side simulation | ❌ landed but FAILED on-chain, error 6087 | `3CHdnmAY5NYatS48q6mgXmno3XfU1uvBAefqmzmZCruTkCF6rAMD5k34DnjjmvdbxvrJCjb3FJfdpEyc4jc8Y5i7` |

User account: `PKBBYQPZH5JdXi2LgG1V9bptY1PoimjrD2H9v6B1NzG` (exists, poolId 0).
Agent SOL after the run: ≈2.29 (0.2 wrapped, rest fees/rent).

## Diagnosis — every client-side layer verified correct

Scripts: `src/dbg-deposit.ts`, `src/dbg-deposit2.ts`, `src/dbg-deposit3.ts`,
`src/dbg-idl.ts`, `src/dbg-groundtruth2.ts`, `src/dbg-groundtruth3.ts`,
`src/dbg-real-deposit.ts`, `src/dbg-real-deposit2.ts`, `src/dbg-deposit-sol.ts`.

1. **Named accounts match the deployed program's own on-chain IDL.**
   The on-chain IDL for `dRifty…33UH` reports version **2.160.0**; its
   `deposit` instruction declares exactly the 7 named accounts SDK 2.156.0
   sends (state, user, userStats, authority, spotMarketVault,
   userTokenAccount, tokenProgram) with args (u16, u64, bool). No
   `spotMarket` named account exists in either IDL — the spot market must
   travel via remaining accounts in both.
2. **The spot market account itself is genuine and healthy.** Spot 0 PDA
   `6gMq3mRCKf8aP3ttTyYhuijVZ2LGi14oDsBbkgubfLB3`: owner = the program,
   data length 776 = `SpotMarket::SIZE` (program source, all tags
   v2.153–v2.162), discriminator `64b1086ba8414127` =
   sha256("account:SpotMarket")[..8], market_index u16 at the loader's
   offset 684 = 0, mint/vault/oracle decode sanely via the SDK and match
   the client cache exactly.
3. **Wire format verified end-to-end.** Decoding the built v0 transaction
   (incl. ALT `FaMS3U4uBojvGn5FSDEPimddcXsCfwkKsFgMVVnDdxGb` resolution)
   shows the program receives exactly: 7 named accounts in IDL order, then
   remaining[0] = spot market 0 (writable), remaining[1] = its oracle
   `9VCioxmni2gDLv11qufWzT3RDERhQE4iY5Gf7NTfYyAV` (a drift-owned
   PythLazerOracle account, discriminator verified).
4. **Composition matrix — all fail identically.** Simulated deposits with
   remaining accounts = [oracle, spot] (SDK default), [spot, oracle],
   [spot] only, [oracle] only, [spot, oracle, mint], [oracle, spot, mint],
   [mint, oracle, spot], [spot, mint, oracle], and **empty** all revert
   with the same 6087 at user.rs:694. Invariance to remaining accounts —
   including empty — rules out ordering/set as the cause.
5. **Not a simulation artifact.** A real `skipPreflight` send landed and
   failed on-chain with the same error (tx `3CHdnmAY…` above).
6. **Not market-specific.** Deposit into spot market 1 (SOL, 0.2 SOL
   wrapped) fails identically: "Could not find spot market 1".
7. **Independent corroboration.** The spot-0 vault's recent history
   contains third-party deposits failing with the *identical* log line
   (slots 465,516,700 / 465,517,231; compositions of 9 and 10 accounts —
   i.e., other clients/SDK versions), and a successful deposit at slot
   457,222,985. The breakage window (≈457M → ≈465M) matches a devnet
   program upgrade.
8. **Source forensics.** The deployed binary reports the failing
   `spot_market_map.get_ref_mut` call at user.rs:694. In every public tag
   that call sits at line 681/682 (v2.148–v2.153) or 702/703
   (v2.154–v2.162/master) — the deployed build is an untagged master
   snapshot between v2.153 and v2.154 (its on-chain IDL is stamped
   2.160.0). `handle_deposit`, `load_maps` and `SpotMarketMap::load` are
   byte-identical across v2.156→v2.160 tags, so the regression lives in
   the deployed snapshot's deposit path (mid-transition builder-fee /
   revenue-share work landed in that window), not in anything a client
   controls.

Exact failing logs (real landed tx `3CHdnmAY…`):

```
Program log: Instruction: Deposit
Program log: Could not find spot market 0 at programs/drift/src/instructions/user.rs:694
Program log: AnchorError occurred. Error Code: SpotMarketNotFound. Error Number: 6087. Error Message: SpotMarketNotFound.
Program dRiftyHA39MWEi3m9aunc5MzRF1JYuBsbn6VPcn33UH failed: custom program error: 0x17c7
```

## What was tried as "the fix" (per the original suspicion)

- Split flow (init tx → faucet tx → standalone deposit): init and faucet
  landed; deposit still reverts. The split itself is sound and is now the
  flow in `src/trade-proof-v2.ts`.
- Remaining-accounts reorder patch ([spot, perp, oracles] instead of the
  SDK's oracles-first): no effect — the failure is invariant to ordering.
  (Kept in `trade-proof-v2.ts` behind the diagnosis; harmless either way.)
- The original suspicion — "SDK's `initializeUserAccountForDevnet`
  composes the deposit's remaining accounts wrongly" — is **disproven**:
  the account *set* is exactly right; the program loses the market
  internally regardless of what any client sends.

## Next hypotheses / what would unblock the trade proof

1. **Upstream fix or redeploy of the devnet program.** Deposits are
   broken venue-wide; only Drift can fix this. Watch: the program's
   upgrade slot / a new successful deposit in the vault's history
   (repeat the `dbg-groundtruth2` scan — first success after slot
   ≈465.5M means the venue healed). **Re-run `npm run trade-proof-v2`
   the moment that happens** — everything else (init, faucet funds,
   order place/read/cancel code) is ready and waiting.
2. **SDK line matching the deployed program (2.160.x).** The parent
   pinned 2.156.0 because npm `latest` (2.163.0-beta) targets the
   "Velocity" program and cannot decode live accounts. If a stable
   2.160.x SDK exists, it is worth ONE simulation test — but expectation
   is low: third-party compositions already fail identically, so this is
   a program bug, not a client mismatch.
3. **No alternate collateral path exists on this program** (revenue-pool
   deposit is not user collateral; there is no second deposit handler),
   and with zero collateral the perp order step cannot pass margin
   checks — so the place/read/cancel leg cannot be demonstrated until
   hypothesis 1 or 2 resolves. Do not loop retries against the broken
   handler; re-check on a schedule instead (e.g., once per day: one
   simulated deposit — free — and only proceed when it passes).

## Trade-proof status

- [x] Agent funded (2.5 SOL devnet, user-claimed)
- [x] User account initialized on-chain
- [x] Quote asset funded via TokenFaucet (1,000 USDC in ATA)
- [ ] Deposit collateral — **BLOCKED venue-side (this document)**
- [ ] Place limit LONG 0.1 SOL @ 50% oracle → read back → cancel → 0 open
      orders — scripted (`src/trade-proof.ts`, `src/trade-proof-v2.ts`),
      cannot run until a deposit lands

## Daily simulated-deposit checks

One simulation per day (`npm run sim-deposit-check`, `src/sim-deposit-check.ts`):
builds the spot-0 deposit instruction and simulates it — nothing is sent.
Both the SDK-default and the spot-first patched compositions are simulated.

| Date | Result |
|---|---|
| 5 Dec 2026, 02:09 UTC | **Still broken.** Both compositions revert in simulation with error 6087 `SpotMarketNotFound` at `user.rs:694` — identical to the landed failure. User account `PKBBYQPZH5JdXi2LgG1V9bptY1PoimjrD2H9v6B1NzG` confirmed to exist. Demo decision for the 6 Dec recording: **Variant B** (venue still broken). |
