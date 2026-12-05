import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {
	checkFences,
	evaluateGuard,
	validateFences,
	type AccountSnapshot,
	type Fences,
	type OrderIntent,
} from './fences';
import { appendGuardLog, readGuardLog } from './guard-log';

const FENCES: Fences = {
	maxLeverage: 3,
	maxRiskPctPerTrade: 2,
	minLiquidationDistancePct: 15,
	dailyLossCapUsd: 50,
};

const ACCOUNT: AccountSnapshot = { equityUsd: 1000, dailyRealizedPnlUsd: 0 };

function intent(overrides: Partial<OrderIntent> = {}): OrderIntent {
	return {
		marketIndex: 0,
		direction: 'long',
		notionalUsd: 300,
		leverage: 3,
		estLiquidationDistancePct: 30,
		estWorstCaseLossUsd: 15,
		...overrides,
	};
}

test('a compliant order is allowed', () => {
	const d = checkFences(FENCES, ACCOUNT, intent());
	assert.equal(d.allowed, true);
	assert.equal(d.violations.length, 0);
});

test('leverage above the fence is refused', () => {
	const d = checkFences(FENCES, ACCOUNT, intent({ leverage: 5 }));
	assert.equal(d.allowed, false);
	assert.equal(d.violations[0].fence, 'maxLeverage');
});

test('worst-case loss above the risk fence is refused', () => {
	// 2% of $1,000 equity = $20 max risk; $25 worst case must fail.
	const d = checkFences(FENCES, ACCOUNT, intent({ estWorstCaseLossUsd: 25 }));
	assert.equal(d.allowed, false);
	assert.ok(d.violations.some((v) => v.fence === 'maxRiskPctPerTrade'));
});

test('liquidation distance inside the fence is refused', () => {
	const d = checkFences(FENCES, ACCOUNT, intent({ estLiquidationDistancePct: 10 }));
	assert.equal(d.allowed, false);
	assert.ok(d.violations.some((v) => v.fence === 'minLiquidationDistancePct'));
});

test('daily loss cap already reached refuses every new order', () => {
	const acc: AccountSnapshot = { equityUsd: 1000, dailyRealizedPnlUsd: -50 };
	const d = checkFences(FENCES, acc, intent());
	assert.equal(d.allowed, false);
	assert.ok(d.violations.some((v) => v.fence === 'dailyLossCapUsd'));
});

test('an order that could breach the daily loss cap is refused', () => {
	const acc: AccountSnapshot = { equityUsd: 1000, dailyRealizedPnlUsd: -40 };
	// $40 already lost + $15 worst case = $55 > $50 cap.
	const d = checkFences(FENCES, acc, intent({ estWorstCaseLossUsd: 15 }));
	assert.equal(d.allowed, false);
	assert.ok(d.violations.some((v) => v.fence === 'dailyLossCapUsd'));
});

test('multiple violations are all reported at once', () => {
	const d = checkFences(
		FENCES,
		ACCOUNT,
		intent({ leverage: 10, estLiquidationDistancePct: 5, estWorstCaseLossUsd: 90 })
	);
	assert.equal(d.allowed, false);
	// leverage + risk % + liquidation distance + daily-cap-could-breach
	assert.equal(d.violations.length, 4);
});

test('invalid fence configuration is reported', () => {
	const problems = validateFences({ ...FENCES, maxLeverage: 0 });
	assert.equal(problems.length, 1);
	assert.deepEqual(validateFences(FENCES), []);
});

test('guard: healthy distance needs no action', () => {
	const e = evaluateGuard(FENCES, { liquidationDistancePct: 30 });
	assert.equal(e.action, 'none');
});

test('guard: warning band places a protective stop', () => {
	// Fence D=15; warning band is [15, 18.75).
	const e = evaluateGuard(FENCES, { liquidationDistancePct: 17 });
	assert.equal(e.action, 'protective-stop');
});

test('guard: breached fence reduces the position', () => {
	const e = evaluateGuard(FENCES, { liquidationDistancePct: 12 });
	assert.equal(e.action, 'reduce');
});

test('guard: critical distance closes in full', () => {
	const e = evaluateGuard(FENCES, { liquidationDistancePct: 5 });
	assert.equal(e.action, 'close');
});

test('guard log appends and reads back JSONL entries', () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'perpguard-log-'));
	const file = path.join(dir, 'guard-log.jsonl');
	const decision = checkFences(FENCES, ACCOUNT, intent({ leverage: 9 }));
	appendGuardLog(file, {
		ts: new Date().toISOString(),
		kind: 'order-decision',
		order: intent({ leverage: 9 }),
		decision,
	});
	const entries = readGuardLog(file);
	assert.equal(entries.length, 1);
	assert.equal(entries[0].decision?.allowed, false);
	assert.equal(entries[0].order?.leverage, 9);
	fs.rmSync(dir, { recursive: true, force: true });
});
