import { makeConnection } from './lib';

// Ground truth: find a recent SUCCESSFUL Deposit into the devnet Drift
// program and dump its exact account list, to diff against ours.
const PROGRAM = 'dRiftyHA39MWEi3m9aunc5MzRF1JYuBsbn6VPcn33UH';

async function main() {
	const connection = makeConnection();
	const sigs = await connection.getSignaturesForAddress(
		// @ts-ignore
		{ toString: () => PROGRAM } as any,
		{ limit: 100 }
	).catch(() => null);
	// The above trick may fail; use PublicKey properly:
	const { PublicKey } = await import('@solana/web3.js');
	const programPk = new PublicKey(PROGRAM);
	const sigInfos = await connection.getSignaturesForAddress(programPk, { limit: 100 });
	console.log('Fetched', sigInfos.length, 'recent program signatures');
	let found = 0;
	for (const si of sigInfos) {
		if (si.err) continue;
		const tx: any = await connection.getTransaction(si.signature, {
			maxSupportedTransactionVersion: 0,
			encoding: 'json',
		});
		if (!tx) continue;
		const logs: string[] = tx.meta?.logMessages ?? [];
		const isDeposit = logs.some((l) => l.includes('Instruction: Deposit'));
		if (!isDeposit) continue;
		const failed = logs.some((l) => l.includes('failed'));
		console.log(`\n=== ${si.signature} (slot ${tx.slot}) deposit-in-tx, failed=${failed} ===`);
		const msg = tx.transaction.message;
		const keys: string[] = (msg.accountKeys as any[]).map((k: any) => (typeof k === 'string' ? k : k.pubkey));
		// loaded addresses (ALT)
		const loaded = tx.meta?.loadedAddresses;
		const allKeys = [...keys, ...(loaded?.writable ?? []), ...(loaded?.readonly ?? [])];
		for (const ix of msg.instructions as any[]) {
			const prog = allKeys[ix.programIdIndex];
			if (prog !== PROGRAM) continue;
			const data = Buffer.from(ix.data, 'base64');
			const disc = data.slice(0, 8).toString('hex');
			console.log(` ix disc=${disc} accounts:`);
			ix.accounts.forEach((ai: number, i: number) => console.log(`   [${i}] ${allKeys[ai]}`));
		}
		found++;
		if (found >= 3) break;
	}
	console.log('\nDeposits found:', found);
}

main().catch((e) => {
	console.error('FATAL', e);
	process.exit(1);
});
