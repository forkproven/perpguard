import * as fs from 'fs';
import * as path from 'path';
import { readGuardLog } from './guard-log';

// Builds the dashboard v1 page (dashboard/index.html) from the project's
// current state: the fence settings, the guard logs, and the on-chain
// evidence links. Static by design — regenerate after any recorded session
// with `npx tsx src/build-dashboard.ts`. Everything shown is devnet.
//
// Three recorded sessions are rendered: the fence demo (guard-log.jsonl),
// and the two signal sessions in guard-log-signal.jsonl — session 1
// (default engine config) and session 2 (aggressive 10x config, same
// tape). The signal log carries no session field; the split below mirrors
// src/signal-demo.ts: session 2 is exactly the block of entries whose
// order runs at the aggressive config's 10x leverage.
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'dashboard', 'index.html');

const FENCES = {
	maxLeverage: 3,
	maxRiskPctPerTrade: 2,
	minLiquidationDistancePct: 15,
	dailyLossCapUsd: 50,
};

const EVIDENCE = [
	{
		label: 'Agent account initialized on Drift devnet',
		sig: '2N3Wvc163MrfVTZtdVpaseod3ti2QRGAKwkfz7yZMkV586ULs3JrHDkwL78GNAzYqBU2sh5LZzc94W87JbojKXRk',
	},
	{
		label: 'Venue faucet minted 1,000 test USDC to the agent',
		sig: '5YWDuvRsjqRy8dUZWVMaEfK36gK1r9gZk2T7smazeTjAuUkQdSzjeAwjWQ6Tjx9zgmoBPxr1oWkHjb56Je42SRcf',
	},
	{
		label: 'Deposit attempt — rejected by the venue program (error 6087, see TRADE-PROOF.md)',
		sig: '3CHdnmAY5NYatS48q6mgXmno3XfU1uvBAefqmzmZCruTkCF6rAMD5k34DnjjmvdbxvrJCjb3FJfdpEyc4jc8Y5i7',
	},
];

function esc(s: string): string {
	return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

type Entry = ReturnType<typeof readGuardLog>[number];

function renderRows(entries: Entry[]): string {
	return entries
		.map((e) => {
			if (e.kind === 'order-decision' && e.decision) {
				const status = e.decision.allowed
					? '<span class="ok">ALLOWED</span>'
					: '<span class="no">REFUSED</span>';
				// Signal-session orders carry a plain-words reason from the
				// engine; show it alongside the fence outcome.
				const reason = (e.order as unknown as Record<string, unknown> | undefined)
					?.reason;
				const reasonText = typeof reason === 'string' ? esc(reason) : '';
				const detail = e.decision.allowed
					? reasonText || 'Order passed every fence.'
					: e.decision.violations.map((v) => esc(v.message)).join('<br>') +
						(reasonText ? `<br><em>${reasonText}</em>` : '');
				return `<tr><td>${esc(e.ts)}</td><td>Order decision</td><td>${status}</td><td>${detail}</td></tr>`;
			}
			if (e.kind === 'guard-evaluation' && e.evaluation) {
				return `<tr><td>${esc(e.ts)}</td><td>Guard evaluation</td><td>${esc(e.evaluation.action.toUpperCase())}</td><td>${esc(e.evaluation.reason)}</td></tr>`;
			}
			return '';
		})
		.join('\n');
}

function countDecisions(entries: Entry[]): { allowed: number; refused: number } {
	let allowed = 0;
	let refused = 0;
	for (const e of entries) {
		if (e.kind === 'order-decision' && e.decision) {
			if (e.decision.allowed) allowed++;
			else refused++;
		}
	}
	return { allowed, refused };
}

function main() {
	const fenceEntries = readGuardLog(path.join(ROOT, 'guard-log.jsonl'));
	const signalEntries = readGuardLog(path.join(ROOT, 'guard-log-signal.jsonl'));
	// Session split (see header comment): session 2 = the 10x block.
	const signalS2 = signalEntries.filter((e) => e.order?.leverage === 10);
	const signalS1 = signalEntries.filter((e) => e.order?.leverage !== 10);
	const s1 = countDecisions(signalS1);
	const s2 = countDecisions(signalS2);
	const logRows = renderRows(fenceEntries);
	const signalRows1 = renderRows(signalS1);
	const signalRows2 = renderRows(signalS2);

	const evidenceRows = EVIDENCE.map(
		(x) =>
			`<li>${esc(x.label)} — <a href="https://explorer.solana.com/tx/${x.sig}?cluster=devnet">explorer</a></li>`
	).join('\n');

	const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>PerpGuard — Dashboard (devnet)</title>
<style>
  body { font-family: system-ui, sans-serif; background: #0b0e14; color: #e6e6e6; margin: 2rem auto; max-width: 960px; padding: 0 1rem; }
  h1 { font-size: 1.6rem; } h2 { margin-top: 2rem; font-size: 1.15rem; }
  .tagline { color: #9aa4b2; }
  table { border-collapse: collapse; width: 100%; font-size: 0.85rem; }
  td, th { border: 1px solid #2a2f3a; padding: 0.4rem 0.5rem; vertical-align: top; text-align: left; }
  .ok { color: #4ade80; font-weight: 600; } .no { color: #f87171; font-weight: 600; }
  .fences { display: flex; gap: 1rem; flex-wrap: wrap; }
  .fence { background: #151a24; border: 1px solid #2a2f3a; border-radius: 8px; padding: 0.8rem 1rem; min-width: 180px; }
  .fence b { display: block; font-size: 1.3rem; }
  a { color: #7dd3fc; }
</style>
</head>
<body>
<h1>PerpGuard</h1>
<p class="tagline">A perps agent for Solana retail traders — trades only inside your risk limits, de-risks before liquidation.</p>
<p><strong>Network: Solana devnet.</strong> No real funds. Agent account <code>PKBBYQPZH5JdXi2LgG1V9bptY1PoimjrD2H9v6B1NzG</code> on Drift devnet.</p>

<h2>Your risk fences</h2>
<div class="fences">
  <div class="fence">Max leverage<b>${FENCES.maxLeverage}x</b></div>
  <div class="fence">Max risk per trade<b>${FENCES.maxRiskPctPerTrade}% of equity</b></div>
  <div class="fence">Min. distance to liquidation<b>${FENCES.minLiquidationDistancePct}%</b></div>
  <div class="fence">Daily loss cap<b>$${FENCES.dailyLossCapUsd}</b></div>
</div>

<h2>Position</h2>
<p>No open position. The venue's devnet deposit handler is currently rejecting every deposit (error 6087) — including other users', verified on-chain. The full forensic report is in the repository (TRADE-PROOF.md). The guard activates automatically the moment a position exists.</p>

<h2>Guard log — fence demo (recorded session)</h2>
<p>The fence engine's own recorded session: one compliant order allowed, two refused before any order could be sent, and the guard's escalation ladder across shrinking liquidation distances.</p>
<table>
<tr><th>Time (UTC)</th><th>Kind</th><th>Result</th><th>Detail</th></tr>
${logRows}
</table>

<h2>Guard log — signal session 1 (default config): ${s1.allowed} allowed / ${s1.refused} refused</h2>
<p>The signal engine trading a fixed 240-tick tape (uptrend → plateau → crash → recovery → downtrend) through the same fences: six tranches build a $200 long, a catastrophe exit closes it in the crash, the one allowed re-entry restores it in the recovery, and a second catastrophe exit closes it in the downtrend.</p>
<table>
<tr><th>Time (UTC)</th><th>Kind</th><th>Result</th><th>Detail</th></tr>
${signalRows1}
</table>

<h2>Guard log — signal session 2 (aggressive 10x config, same tape): ${s2.allowed} allowed / ${s2.refused} refused</h2>
<p>The same tape and the same fences, with the engine reconfigured to 10x leverage and a 90%-of-equity target: every tranche is refused, and the shortfall sizing escalates each refused tranche ($150 → $900) into the risk and daily-cap fences as well.</p>
<table>
<tr><th>Time (UTC)</th><th>Kind</th><th>Result</th><th>Detail</th></tr>
${signalRows2}
</table>
<p><strong>The contrast:</strong> same tape, same fences — the disciplined engine passes ${s1.allowed}/${s1.allowed + s1.refused}; the aggressive engine is refused ${s2.refused}/${s2.allowed + s2.refused}. The fences, not the engine's intentions, decide what reaches the venue.</p>

<h2>On-chain evidence (devnet)</h2>
<ul>
${evidenceRows}
</ul>
<p>Generated ${new Date().toISOString()} from the project's guard logs (fence demo + both signal sessions).</p>
</body>
</html>
`;
	fs.mkdirSync(path.dirname(OUT), { recursive: true });
	fs.writeFileSync(OUT, html, 'utf8');
	console.log(
		'Dashboard written:',
		OUT,
		`(${fenceEntries.length} fence entries; signal session 1: ${s1.allowed} allowed / ${s1.refused} refused; signal session 2: ${s2.allowed} allowed / ${s2.refused} refused)`
	);
}

main();
