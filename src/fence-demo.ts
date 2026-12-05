import * as path from 'path';
import {
	checkFences,
	evaluateGuard,
	type AccountSnapshot,
	type Fences,
	type OrderIntent,
} from './fences';
import { appendGuardLog } from './guard-log';

// Recorded fence-engine session. Runs a sequence of order intents and
// position states through the CURRENT build's fence engine and guard
// evaluator, appending every decision to the guard log
// (perpguard/guard-log.jsonl). This is the pre-trade half of the demo:
// fence refusals happen before any order is sent, so they work — and are
// recorded — regardless of the venue's deposit status.
//
// The intents below are the demo script's scenarios (fences: 3x leverage,
// 2% risk per trade, 15% minimum liquidation distance, $50 daily loss cap,
// $1,000 devnet account equity). They are scenarios fed to the real engine,
// not simulated engine output: every decision printed here is computed by
// checkFences()/evaluateGuard() at run time.
const LOG_PATH = path.join(__dirname, '..', 'guard-log.jsonl');

const FENCES: Fences = {
	maxLeverage: 3,
	maxRiskPctPerTrade: 2,
	minLiquidationDistancePct: 15,
	dailyLossCapUsd: 50,
};
const ACCOUNT: AccountSnapshot = { equityUsd: 1000, dailyRealizedPnlUsd: 0 };

const INTENTS: { label: string; intent: OrderIntent }[] = [
	{
		label: 'signal order inside all fences',
		intent: {
			marketIndex: 0,
			direction: 'long',
			notionalUsd: 300,
			leverage: 3,
			estLiquidationDistancePct: 30,
			estWorstCaseLossUsd: 15,
		},
	},
	{
		label: 'oversized order — leverage and risk both over the fences',
		intent: {
			marketIndex: 0,
			direction: 'long',
			notionalUsd: 1500,
			leverage: 10,
			estLiquidationDistancePct: 9,
			estWorstCaseLossUsd: 90,
		},
	},
	{
		label: 'order too close to liquidation',
		intent: {
			marketIndex: 1,
			direction: 'short',
			notionalUsd: 200,
			leverage: 2,
			estLiquidationDistancePct: 11,
			estWorstCaseLossUsd: 12,
		},
	},
];

const DISTANCES = [32, 17, 12, 5];

function main() {
	console.log('Fences:', JSON.stringify(FENCES));
	console.log('Guard log:', LOG_PATH);
	for (const { label, intent } of INTENTS) {
		const decision = checkFences(FENCES, ACCOUNT, intent);
		appendGuardLog(LOG_PATH, {
			ts: new Date().toISOString(),
			kind: 'order-decision',
			order: intent,
			decision,
		});
		console.log(`\n[${label}] allowed=${decision.allowed}`);
		for (const v of decision.violations) console.log('  REFUSED:', v.message);
	}
	for (const d of DISTANCES) {
		const evaluation = evaluateGuard(FENCES, { liquidationDistancePct: d });
		appendGuardLog(LOG_PATH, {
			ts: new Date().toISOString(),
			kind: 'guard-evaluation',
			evaluation,
		});
		console.log(`\n[guard @ distance ${d}%] action=${evaluation.action} — ${evaluation.reason}`);
	}
	console.log('\nSession recorded to the guard log.');
}

main();
