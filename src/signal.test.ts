import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	SignalEngine,
	estimateLiquidationDistancePct,
	trailingReturnPct,
	type SignalIntent,
} from './signal';
import { checkFences, type AccountSnapshot, type Fences } from './fences';

const ACCOUNT: AccountSnapshot = { equityUsd: 1000, dailyRealizedPnlUsd: 0 };
const FENCES: Fences = {
	maxLeverage: 3,
	maxRiskPctPerTrade: 2,
	minLiquidationDistancePct: 15,
	dailyLossCapUsd: 50,
};

// Small constants so the tapes below stay hand-checkable: target is
// 0.3 * $1,000 = $300, built in 3 tranches of $100.
const CFG = {
	lookbackBars: 10,
	tranches: 3,
	trancheEveryTicks: 2,
	checkEveryTicks: 5,
	targetEquityFraction: 0.3,
	leverage: 3,
	disasterStopPct: 8,
	exitTrailingPct: -4,
	reenterTrailingPct: -1,
};

function ramp(start: number, perTick: number, n: number): number[] {
	const out: number[] = [];
	let p = start;
	for (let i = 0; i < n; i++) {
		out.push(p);
		p *= 1 + perTick;
	}
	return out;
}

function runTape(
	engine: SignalEngine,
	prices: number[],
	settle: (intent: SignalIntent, tick: number) => boolean = () => true
): { tick: number; intent: SignalIntent }[] {
	const out: { tick: number; intent: SignalIntent }[] = [];
	prices.forEach((p, i) => {
		const intent = engine.nextIntent(p, ACCOUNT);
		if (intent) {
			out.push({ tick: i, intent });
			if (settle(intent, i)) engine.applyFill(intent, p);
			else engine.applyRejection(intent);
		}
	});
	return out;
}

test('trailing return needs a full lookback window, then reads the window', () => {
	assert.equal(trailingReturnPct([100, 101, 102], 10), null);
	const closes = ramp(100, 0.01, 11); // 100 -> 100 * 1.01^10 over the window
	const tr = trailingReturnPct(closes, 10);
	assert.ok(tr !== null && Math.abs(tr - (Math.pow(1.01, 10) - 1) * 100) < 1e-9);
});

test('liquidation distance estimate falls as leverage rises', () => {
	const d3 = estimateLiquidationDistancePct(3, 0.04);
	assert.ok(Math.abs(d3 - 29.33) < 0.001);
	assert.ok(estimateLiquidationDistancePct(10, 0.04) < d3);
	assert.ok(estimateLiquidationDistancePct(2, 0.04) > d3);
});

test('no intent during warmup; first tranche when the lookback fills', () => {
	const engine = new SignalEngine(CFG);
	const intents = runTape(engine, ramp(100, 0.005, 10));
	assert.equal(intents.length, 0);
	const more = runTape(engine, ramp(105.1, 0.005, 1));
	assert.equal(more.length, 1);
	assert.equal(more[0].intent.kind, 'open');
});

test('tranched entry builds the full target in spaced long tranches', () => {
	const engine = new SignalEngine(CFG);
	const intents = runTape(engine, ramp(100, 0.005, 40));
	const opens = intents.filter((x) => x.intent.kind === 'open');
	assert.equal(opens.length, 3);
	assert.deepEqual(
		opens.map((x) => x.tick),
		[10, 12, 14]
	);
	assert.ok(opens.every((x) => x.intent.direction === 'long'));
	const total = opens.reduce((s, x) => s + x.intent.notionalUsd, 0);
	assert.ok(Math.abs(total - 300) < 1e-9);
	const snap = engine.snapshot();
	assert.equal(snap.phase, 'holding');
	assert.equal(snap.openNotionalUsd, 300);
});

test('falling momentum enters short', () => {
	const engine = new SignalEngine(CFG);
	const intents = runTape(engine, ramp(100, -0.005, 20));
	const opens = intents.filter((x) => x.intent.kind === 'open');
	assert.equal(opens.length, 3);
	assert.ok(opens.every((x) => x.intent.direction === 'short'));
});

test('determinism: the same tape produces byte-identical intents', () => {
	const tape = [...ramp(100, 0.005, 20), ...ramp(110, -0.007, 20), ...ramp(95, 0.01, 20)];
	const a = runTape(new SignalEngine(CFG), tape).map((x) => JSON.stringify(x.intent));
	const b = runTape(new SignalEngine(CFG), tape).map((x) => JSON.stringify(x.intent));
	assert.deepEqual(a, b);
});

test('disaster stop closes on a sudden 8%+ adverse gap', () => {
	const engine = new SignalEngine(CFG);
	const up = ramp(100, 0.005, 20); // entry fills at ticks 10/12/14, avg ~106
	const gap = [up[up.length - 1] * 0.87];
	const intents = runTape(engine, [...up, ...gap]);
	const closes = intents.filter((x) => x.intent.kind === 'close');
	assert.equal(closes.length, 1);
	assert.match(closes[0].intent.reason, /Disaster stop/);
	assert.equal(engine.snapshot().openNotionalUsd, 0);
});

test('catastrophe exit closes a slow bleed at a check tick', () => {
	const engine = new SignalEngine(CFG);
	// Rise into the entry, then bleed -0.7%/tick: trailing (10) crosses -4%
	// at a check long before price is 8% under the ~106 average entry.
	const tape = [...ramp(100, 0.005, 15), ...ramp(107.6, -0.007, 25)];
	const intents = runTape(engine, tape);
	const closes = intents.filter((x) => x.intent.kind === 'close');
	assert.equal(closes.length, 1);
	assert.match(closes[0].intent.reason, /Catastrophe exit/);
});

test('exactly one re-entry after an exit, even across two recoveries', () => {
	const engine = new SignalEngine(CFG);
	const tape = [
		...ramp(100, 0.005, 15), // entry
		...ramp(107.6, -0.007, 15), // bleed -> catastrophe exit
		...ramp(96.9, 0.01, 30), // recovery -> the one re-entry
		...ramp(130.5, -0.01, 20), // second crash -> second exit
		...ramp(106.9, 0.01, 40), // second recovery -> NO second re-entry
	];
	const intents = runTape(engine, tape);
	const opens = intents.filter((x) => x.intent.kind === 'open');
	const closes = intents.filter((x) => x.intent.kind === 'close');
	assert.equal(closes.length, 2);
	// 3 entry tranches + exactly 1 re-entry (a single full-target intent).
	assert.equal(opens.length, 4);
	const reentry = opens[3];
	assert.match(reentry.intent.reason, /Re-entry/);
	assert.ok(Math.abs(reentry.intent.notionalUsd - 300) < 1e-9);
	assert.equal(engine.snapshot().reentered, true);
	assert.equal(engine.snapshot().openNotionalUsd, 0);
});

test('a refused tranche grows the next tranche (shortfall sizing)', () => {
	const engine = new SignalEngine(CFG);
	let refused = false;
	const intents = runTape(engine, ramp(100, 0.005, 20), (intent) => {
		if (!refused && intent.kind === 'open') {
			refused = true;
			return false; // refuse the first tranche only
		}
		return true;
	});
	const opens = intents.filter((x) => x.intent.kind === 'open');
	assert.equal(opens.length, 3);
	assert.ok(Math.abs(opens[0].intent.notionalUsd - 100) < 1e-9);
	// Shortfall $300 over 2 remaining tranches -> $150.
	assert.ok(Math.abs(opens[1].intent.notionalUsd - 150) < 1e-9);
	assert.ok(Math.abs(opens[2].intent.notionalUsd - 150) < 1e-9);
});

test('signal opens pass the fences at default config; aggressive config is refused', () => {
	const engine = new SignalEngine(CFG);
	const intents = runTape(engine, ramp(100, 0.005, 20));
	for (const { intent } of intents) {
		const d = checkFences(FENCES, ACCOUNT, intent);
		assert.equal(d.allowed, true, `expected allowed, got ${JSON.stringify(d.violations)}`);
	}
	const aggressive = new SignalEngine({ ...CFG, leverage: 10 });
	const bad = runTape(aggressive, ramp(100, 0.005, 12));
	assert.ok(bad.length > 0);
	const d = checkFences(FENCES, ACCOUNT, bad[0].intent);
	assert.equal(d.allowed, false);
	assert.ok(d.violations.some((v) => v.fence === 'maxLeverage'));
	assert.ok(d.violations.some((v) => v.fence === 'minLiquidationDistancePct'));
});

test('a close intent is fence-clean even after a losing day', () => {
	const engine = new SignalEngine(CFG);
	const tape = [...ramp(100, 0.005, 20), 95]; // disaster-stop close at the last tick
	const intents = runTape(engine, tape);
	const close = intents.find((x) => x.intent.kind === 'close');
	assert.ok(close);
	const losingDay: AccountSnapshot = { equityUsd: 1000, dailyRealizedPnlUsd: -40 };
	const d = checkFences(FENCES, losingDay, close.intent);
	assert.equal(d.allowed, true);
});
