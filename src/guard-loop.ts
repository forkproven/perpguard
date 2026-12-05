import * as path from 'path';
import { getUserAccountPublicKeySync } from '@drift-labs/sdk';
import { makeDriftClient } from './lib';
import { evaluateGuard, type Fences } from './fences';
import { appendGuardLog } from './guard-log';

// PerpGuard guard loop — Milestone 2, item 3.
//
// Polls the agent's Drift devnet account, and for every open perp position
// computes the distance to the liquidation price and runs it through
// evaluateGuard(). Decisions are appended to the guard log; when the guard
// calls for an action, the action is recorded with its reason. On-chain
// execution of reduce/close wires into the same decision point — while the
// venue's deposit handler is broken (see TRADE-PROOF.md) no position can
// exist, so a healthy run today reports "no open positions" and exits.
//
// Usage: npx tsx src/guard-loop.ts [--cycles N] [--interval SECONDS]
const LOG_PATH = path.join(__dirname, '..', 'guard-log.jsonl');

const FENCES: Fences = {
	maxLeverage: 3,
	maxRiskPctPerTrade: 2,
	minLiquidationDistancePct: 15,
	dailyLossCapUsd: 50,
};

function argValue(flag: string, fallback: number): number {
	const i = process.argv.indexOf(flag);
	if (i >= 0 && process.argv[i + 1]) return Number(process.argv[i + 1]);
	return fallback;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
	const cycles = argValue('--cycles', 1);
	const intervalSec = argValue('--interval', 15);
	const { driftClient, keypair } = await makeDriftClient();
	console.log('Agent public key:', keypair.publicKey.toBase58());
	await driftClient.subscribe();
	await driftClient.addUser(0);
	const user = driftClient.getUser(0);
	const userPk = getUserAccountPublicKeySync(driftClient.program.programId, keypair.publicKey, 0);
	console.log('Watching user account:', userPk.toBase58());

	for (let cycle = 1; cycle <= cycles; cycle++) {
		const userAcct: any = user.getUserAccount();
		const openPositions = (userAcct.perpPositions ?? []).filter(
			(p: any) => p.baseAssetAmount && !p.baseAssetAmount.isZero()
		);
		console.log(`[cycle ${cycle}/${cycles}] open perp positions: ${openPositions.length}`);
		if (openPositions.length === 0) {
			console.log('  No open position — nothing for the guard to protect this cycle.');
		}
		for (const p of openPositions) {
			const marketIndex: number = p.marketIndex;
			const liqPrice = user.liquidationPrice(marketIndex);
			const oraclePrice = driftClient.getOracleDataForPerpMarket(marketIndex).price;
			// Both are BNs in PRICE_PRECISION; distance is their relative gap, in percent.
			const distPct =
				Math.abs(oraclePrice.sub(liqPrice).toNumber() / oraclePrice.toNumber()) * 100;
			const evaluation = evaluateGuard(FENCES, { liquidationDistancePct: distPct });
			appendGuardLog(LOG_PATH, {
				ts: new Date().toISOString(),
				kind: 'guard-evaluation',
				evaluation,
			});
			console.log(
				`  market ${marketIndex}: liquidation distance ${distPct.toFixed(2)}% -> action=${evaluation.action}`
			);
		}
		if (cycle < cycles) await sleep(intervalSec * 1000);
	}
	await driftClient.unsubscribe();
	console.log('Guard loop done.');
}

main().catch((e) => {
	console.error('FATAL', e);
	process.exit(1);
});
