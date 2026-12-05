import * as path from 'path';
import {
	checkFences,
	type AccountSnapshot,
	type Fences,
} from './fences';
import { appendGuardLog } from './guard-log';
import { SignalEngine, DEFAULT_SIGNAL_CONFIG, type SignalIntent } from './signal';

// Signal-driven session — Milestone 2, item 2 wired end to end.
//
// Same shape as fence-demo.ts, but the order intents are no longer
// scripted scenarios: they are emitted live by the ported signal engine
// (src/signal.ts) as it consumes a deterministic price tape, and every
// intent is judged by the real fence engine and recorded to a SEPARATE
// guard log (perpguard/guard-log-signal.jsonl) so the fence-demo
// evidence file (guard-log.jsonl) stays untouched.
//
// The tape is a fixed synthetic SOL path (uptrend -> plateau -> crash ->
// recovery -> downtrend) generated from a formula — no randomness, no
// network — so the session is reproducible byte for byte apart from the
// wall-clock timestamps. It exercises the full state machine: tranched
// entry, catastrophe exit, the one allowed re-entry, second exit.
//
// Session 1 runs the engine at its default config, sized so even the
// full-size re-entry fits the fences (target 20% of equity; the engine's
// worst case is its 8% disaster stop, so a full-size intent risks 1.6%
// of equity against the 2% fence). Session 2 runs the SAME tape through
// an aggressively configured engine (10x leverage, 90% target) — the
// fences refuse every intent it emits, which is the point of the fences.
const LOG_PATH = path.join(__dirname, '..', 'guard-log-signal.jsonl');

const FENCES: Fences = {
	maxLeverage: 3,
	maxRiskPctPerTrade: 2,
	minLiquidationDistancePct: 15,
	dailyLossCapUsd: 50,
};
const ACCOUNT: AccountSnapshot = { equityUsd: 1000, dailyRealizedPnlUsd: 0 };

/** Deterministic tape: piecewise trend segments with a small fixed wiggle. */
function buildTape(): number[] {
	const segments: { ticks: number; perTick: number }[] = [
		{ ticks: 60, perTick: 0.004 }, // uptrend: entry tranches build long
		{ ticks: 40, perTick: 0.0005 }, // plateau: hold
		{ ticks: 40, perTick: -0.009 }, // crash: catastrophe exit
		{ ticks: 50, perTick: 0.0055 }, // recovery: the one re-entry
		{ ticks: 50, perTick: -0.005 }, // downtrend: second exit, no re-entry left
	];
	const prices: number[] = [];
	let p = 100;
	let i = 0;
	for (const seg of segments) {
		for (let k = 0; k < seg.ticks; k++) {
			prices.push(p * (1 + 0.003 * Math.sin(i * 1.3)));
			p *= 1 + seg.perTick;
			i++;
		}
	}
	return prices;
}

function runSession(label: string, engine: SignalEngine, tape: number[]): { allowed: number; refused: number } {
	console.log(`\n=== ${label} ===`);
	let allowed = 0;
	let refused = 0;
	tape.forEach((price, tick) => {
		const intent: SignalIntent | null = engine.nextIntent(price, ACCOUNT);
		if (!intent) return;
		const decision = checkFences(FENCES, ACCOUNT, intent);
		appendGuardLog(LOG_PATH, {
			ts: new Date().toISOString(),
			kind: 'order-decision',
			order: intent,
			decision,
		});
		if (decision.allowed) {
			allowed++;
			engine.applyFill(intent, price);
			console.log(
				`[tick ${tick}] $${price.toFixed(2)} ${intent.kind.toUpperCase()} ${intent.direction} ` +
					`$${intent.notionalUsd.toFixed(2)} @${intent.leverage}x -> ALLOWED — ${intent.reason}`
			);
		} else {
			refused++;
			engine.applyRejection(intent);
			console.log(
				`[tick ${tick}] $${price.toFixed(2)} ${intent.kind.toUpperCase()} ${intent.direction} ` +
					`$${intent.notionalUsd.toFixed(2)} @${intent.leverage}x -> REFUSED — ${intent.reason}`
			);
			for (const v of decision.violations) console.log('  REFUSED:', v.message);
		}
	});
	const snap = engine.snapshot();
	console.log(
		`Session end: phase=${snap.phase} openNotional=$${snap.openNotionalUsd.toFixed(2)} ` +
			`reentered=${snap.reentered} allowed=${allowed} refused=${refused}`
	);
	return { allowed, refused };
}

function main() {
	const tape = buildTape();
	console.log('Fences:', JSON.stringify(FENCES));
	console.log('Guard log (signal session):', LOG_PATH);
	console.log(`Tape: ${tape.length} ticks, start $${tape[0].toFixed(2)}, end $${tape[tape.length - 1].toFixed(2)}`);

	const s1 = runSession(
		'Session 1 — signal engine, default config (target 20% of equity)',
		new SignalEngine({ ...DEFAULT_SIGNAL_CONFIG, targetEquityFraction: 0.2 }),
		tape
	);
	const s2 = runSession(
		'Session 2 — same tape, aggressive engine config (10x, 90% target): fences refuse',
		new SignalEngine({ ...DEFAULT_SIGNAL_CONFIG, leverage: 10, targetEquityFraction: 0.9 }),
		tape
	);
	console.log(
		`\nRecorded to the signal guard log: session 1 allowed=${s1.allowed} refused=${s1.refused}; ` +
			`session 2 allowed=${s2.allowed} refused=${s2.refused}.`
	);
}

main();
