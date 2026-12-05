# RECORDING RUNBOOK — PerpGuard demo video, Saturday 6 Dec 2026

One combined pitch+demo video, **hard cap 3:00** (target 2:45–3:00).
Default plan: **Variant B** (forensic — the venue is the story). Variant A
only if the morning deposit check passes (Gate 0 below). Submit is 7 Dec;
this runbook is recording only — nothing is submitted today.

Narration rule: every spoken line below is copied from verified text
(SUBMISSION-DRAFT-V2, whose figures were all checked 5 Dec — see
PREP-LOG-2026-12-05 §1) or read directly off the recorded guard logs.
**The Solflare "$15M in six days" figure is banned from this video** —
unconfirmed on its cited source; it has been purged from SELLING-PACK §2.
The verified replacement, if Solflare is mentioned at all: "Solflare
launched perps inside its wallet in August 2026 with 65+ markets."

Production rules (from the winner playbook, via SELLING-PACK §3): record
from a session that really ran; never cut a failure deceptively — in
Variant B the failure *is* the content; clear narration beats editing;
every link shown must open for a judge.

---

## Pre-flight (before Gate 0, ~30 min before recording)

1. Terminal in `~/workspace/hackathon-solana-perps/perpguard/`, with the
   same proxy environment as the 5 Dec checks (the network scripts stall
   without it).
2. **Back up the guard logs, then clear them** — both demo scripts
   APPEND, so an on-camera re-run against the existing files would
   double every entry and break the dashboard counts:
   ```
   cp guard-log.jsonl guard-log.jsonl.5dec.bak
   cp guard-log-signal.jsonl guard-log-signal.jsonl.5dec.bak
   rm guard-log.jsonl guard-log-signal.jsonl
   ```
   The on-camera runs below recreate them (identical decisions; only
   timestamps differ). If a take fails and must be redone, restore from
   the `.bak` files instead of re-running a demo twice.
3. Browser tabs open in advance (devnet explorer):
   - Init: `https://explorer.solana.com/tx/2N3Wvc163MrfVTZtdVpaseod3ti2QRGAKwkfz7yZMkV586ULs3JrHDkwL78GNAzYqBU2sh5LZzc94W87JbojKXRk?cluster=devnet`
   - Faucet: `https://explorer.solana.com/tx/5YWDuvRsjqRy8dUZWVMaEfK36gK1r9gZk2T7smazeTjAuUkQdSzjeAwjWQ6Tjx9zgmoBPxr1oWkHjb56Je42SRcf?cluster=devnet`
   - Failed deposit: `https://explorer.solana.com/tx/3CHdnmAY5NYatS48q6mgXmno3XfU1uvBAefqmzmZCruTkCF6rAMD5k34DnjjmvdbxvrJCjb3FJfdpEyc4jc8Y5i7?cluster=devnet`
   - `dashboard/index.html` (already regenerated with all three
     sessions — do not rebuild until after the on-camera demo runs).
4. Screen layout: terminal left, browser right. Font large enough that
   ALLOWED / REFUSED lines are readable at 1080p.

## Gate 0 — the deposit verdict (off-camera, morning of 6 Dec)

Run, from `perpguard/`:

```
npm run sim-deposit-check
```

Simulation only — nothing is sent. Append the dated result to the
"Daily simulated-deposit checks" table in TRADE-PROOF.md, exactly as the
5 Dec row was recorded.

- **Both compositions still revert with error 6087 `SpotMarketNotFound`
  at `user.rs:694`** → **Variant B. Record the shot list below as
  written.** (This is the expected outcome; the 5 Dec check failed
  identically.)
- **The check passes** → **Variant A branch** (next section). Do not
  record Variant B.

## Variant A branch (only if Gate 0 passes)

1. Fire the full trade proof: `npm run trade-proof-v2` (deposit → place
   order → read back → cancel). Confirm every step lands and collect the
   explorer links.
2. Replace Shot 3 below with the live flow: deposit succeeds → agent
   opens the position → dashboard shows the position and its liquidation
   distance live. Narration follows the action; the "aha" moments are
   the fence refusal (Shot 4) and the guard's de-risk.
3. Shots 1, 2, 4, 5, 6, 7 are unchanged.
4. Note for 7 Dec finalization (not today): per the draft's own
   instruction, the venue section then moves below Evidence as an
   appendix with the completed trade-proof results.

---

## Shot list — Variant B (total 3:00)

### Shot 1 — Hook (0:00–0:18)

- **On screen:** black → one large line of text, then a SOL price chart
  with a sharp wick crossing a "liquidation" line.
- **Command:** none (title card / chart graphic, prepared in advance).
- **Narration (verified — SSRN abstract checked word-for-word 5 Dec):**
  > "Retail perps traders lost $226 million to forced liquidations alone
  > in fifteen months on one venue's on-chain record. Not because they
  > were wrong — because they weren't watching."
- **On-screen citation, small:** "Jia et al., 2026, SSRN".
- **Fallback:** if the chart graphic isn't ready, hold the text card for
  the full 18 s — the line carries the shot on its own.

### Shot 2 — What PerpGuard is (0:18–0:35)

- **On screen:** the dashboard, empty and clean (`dashboard/index.html`,
  top of page: title, tagline, the four fence cards).
- **Command:** none (dashboard already open from pre-flight).
- **Narration (draft one-liner, verbatim):**
  > "PerpGuard is a perps agent for Solana retail traders — it trades
  > only inside your risk limits, and de-risks before liquidation. It is
  > built for the trader on their phone, after work, who cannot watch a
  > position all night."
- **Fallback:** if the dashboard file fails to render, use the README's
  opening screen instead; the narration is unchanged.

### Shot 3 — The venue verdict (0:35–1:05) — the forensic core

- **On screen, in order:** the three pre-opened explorer tabs.
  1. Init tx `2N3Wvc…KXRk` — success: the agent account exists on-chain.
  2. Faucet tx `5YWDuv…SRcf` — success: the venue's own faucet funded
     the agent with 1,000 test USDC.
  3. Deposit tx `3CHdnm…Y5i7` — failed on-chain: open the log and land on
     "Could not find spot market 0" / error 6087 at `user.rs:694`.
- **Command:** none on camera (these are landed transactions). If a
  judge-facing re-run is wanted, Gate 0's `npm run sim-deposit-check`
  output from this morning may be shown in the terminal instead of
  tab 3 — it is the same error, produced today.
- **Narration (from the draft's venue section + SELLING-PACK 4b, all
  figures verified 5 Dec):**
  > "This is the venue's deposit handler failing — for every user, not
  > just us. Our account initialized on-chain; the venue's own faucet
  > funded it; the deposit landed and failed with error 6087. We tested
  > nine different transaction compositions — all fail with the
  > identical error at the identical source line, and other users'
  > deposits fail with the identical log in the vault's own history. We
  > proved it, slot by slot and signature by signature; the full report
  > is in our repo, and any judge can re-run it. The moment the venue
  > heals, one command runs the full trade. Everything the guard
  > controls, it controls today — watch it refuse."
- **Fallback:** if explorer is slow or unreachable, cut to TRADE-PROOF.md
  in the editor: show the three signatures and the "Daily
  simulated-deposit checks" table (5 Dec row + this morning's row). Do
  not wait on a spinner — the forensic document *is* this shot's
  evidence.

### Shot 4 — Fence refusals (1:05–1:40)

- **On screen:** terminal running the fence demo live; the three order
  decisions land one by one — 1 ALLOWED, then the oversized order
  REFUSED on four fences at once (leverage 10x vs the 3x fence; $90
  worst case vs the 2%-of-equity fence; 9% distance vs the 15% fence;
  the $50 daily cap), then the too-close order REFUSED on distance;
  the guard escalation ladder follows (none → protective stop → reduce
  → close).
- **Command:** `npm run fence-demo`
- **Narration (draft Solution §1, verbatim where quoted):**
  > "Any order that would violate a fence is refused before it is sent,
  > and the refusal is recorded in a public guard log. This order breaks
  > four fences at once — leverage, risk per trade, liquidation
  > distance, and the daily loss cap — so it never leaves the machine.
  > And as a position's distance to liquidation shrinks, the guard
  > escalates: protective stop, reduce, close."
- **Fallback:** the demo is local and deterministic; if the live run's
  output is messy on camera, cut to the dashboard's "Guard log — fence
  demo" table (same recorded session, same numbers). If the run itself
  errors, restore `guard-log.jsonl` from the `.5dec.bak` backup, rebuild
  the dashboard (`npm run build-dashboard`), and shoot the table only.

### Shot 5 — The signal contrast (1:40–2:25)

- **On screen:** terminal running the signal demo; Session 1's decisions
  scroll (9 ALLOWED), then Session 2's (6 REFUSED, notionals escalating
  $150 → $900). End the shot on the demo's own summary line:
  "session 1 allowed=9 refused=0; session 2 allowed=0 refused=6".
- **Command:** `npm run signal-demo`
- **Narration (every number read off the recorded log):**
  > "Same signal engine, same 240-tick tape — a rise, a crash, a
  > recovery, a fall. With disciplined settings, nine orders pass the
  > fences: it builds a $200 position in six tranches, exits the crash
  > on its catastrophe rule, re-enters exactly once in the recovery,
  > and gets out again. Now the same engine told to be aggressive —
  > 10x leverage, a 90% target. Six orders, six refusals. Every tranche
  > stopped before it could be sent, and the harder it pushed — $150,
  > $300, $900 — the more fences it hit. The engine proposes; the
  > fences decide."
- **Fallback:** if the console output scrolls too fast to read, don't
  re-run (the log appends — a second run corrupts the counts). Cut to
  the dashboard's two signal tables and the contrast line; restore the
  signal log from `.5dec.bak` + rebuild the dashboard if the file was
  touched.

### Shot 6 — The dashboard (2:25–2:45)

- **On screen:** rebuild first (off-camera, one command:
  `npm run build-dashboard`), then open `dashboard/index.html` and
  scroll slowly: fence cards → the Position panel, which states the
  venue blocker plainly → the three guard-log tables → the on-chain
  evidence list; click one explorer link to show it resolves.
- **Command:** `npm run build-dashboard` (before the shot, not during).
- **Narration:**
  > "Everything you just saw is on one page: the fences, the position,
  > every order the agent took and every order it refused, and the
  > on-chain evidence — each action a transaction anyone can open and
  > verify."
- **Fallback:** if the rebuild fails, yesterday's dashboard build is
  still on disk with the fence session; shoot Shots 4–5 from the
  terminal and logs alone and skip the click-through.

### Shot 7 — Close (2:45–3:00)

- **On screen:** the one-liner as a text card, then the project name.
- **Command:** none.
- **Narration (draft Why-Solana close, verbatim, then the one-liner):**
  > "Every liquidation PerpGuard prevents is a retail trader who stays
  > in Solana perps instead of churning out. PerpGuard — the bodyguard,
  > not the gambler."
- **Fallback:** none needed (title card).

---

## After the take

1. Verify the recreated logs: `guard-log.jsonl` = 7 entries (1 allowed /
   2 refused + 4 guard evaluations); `guard-log-signal.jsonl` = 15
   decisions (session 1: 9/0; session 2: 0/6). Rebuild the dashboard and
   confirm the headings read "9 allowed / 0 refused" and "0 allowed /
   6 refused". If a take required a restore, the `.5dec.bak` files hold
   the original 5 Dec sessions — either version is valid evidence; note
   which one shipped in the 7 Dec finalization pass.
2. Append today's Gate 0 result to TRADE-PROOF.md (already done in
   Gate 0 — confirm the row is there).
3. Do NOT fill the draft's video-URL slot or submit anything today;
   links and finalization are the 7 Dec pass.
