import { PublicKey } from '@solana/web3.js';
import { makeConnection } from './lib';

// Ground truth v2: walk recent txs touching the spot-0 VAULT token account
// (every deposit/withdraw touches it), find Drift Deposit instructions,
// and report success/failure + full account lists. Paced to avoid 429s.
const VAULT = new PublicKey('GXWqPpjQpdz7KZw9p7f5PX2eGxHAhvpNXiviFkAB8zXg');
const PROGRAM = 'dRiftyHA39MWEi3m9aunc5MzRF1JYuBsbn6VPcn33UH';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
	const connection = makeConnection();
	const sigInfos = await connection.getSignaturesForAddress(VAULT, { limit: 1000 });
	console.log('vault signatures fetched:', sigInfos.length);
	let checked = 0;
	let deposits = 0;
	for (const si of sigInfos) {
		if (si.signature.startsWith('3CHdnmAY')) continue; // our own failed attempt
		if (checked >= 60 || deposits >= 4) break;
		await sleep(800);
		let tx: any = null;
		try {
			tx = await connection.getTransaction(si.signature, {
				maxSupportedTransactionVersion: 0,
				encoding: 'json',
			});
		} catch {
			continue;
		}
		checked++;
		if (!tx) continue;
		const logs: string[] = tx.meta?.logMessages ?? [];
		if (!logs.some((l) => l.includes('Instruction: Deposit'))) continue;
		deposits++;
		const failed = !!tx.meta?.err;
		console.log(`\n=== deposit tx ${si.signature} slot=${tx.slot} failed=${failed} ===`);
		const msg = tx.transaction.message;
		const rawKeys: any[] = (msg as any).accountKeys ?? [];
		const staticKeys: string[] = rawKeys.map((k: any) => (typeof k === 'string' ? k : k.pubkey));
		const loaded = tx.meta?.loadedAddresses;
		const allKeys = [...staticKeys, ...(loaded?.writable ?? []), ...(loaded?.readonly ?? [])];
		for (const ix of msg.instructions as any[]) {
			if (allKeys[ix.programIdIndex] !== PROGRAM) continue;
			const data = Buffer.from(ix.data, 'base64');
			if (data.slice(0, 8).toString('hex') !== 'f223c68952e1f2b6') continue;
			console.log(' deposit ix accounts:');
			ix.accounts.forEach((ai: number, i: number) => console.log(`   [${i}] ${allKeys[ai]}`));
			const relevant = logs.filter((l) => l.includes('spot market') || l.includes('Deposit') || l.includes('failed'));
			for (const l of relevant) console.log('   log:', l);
		}
	}
	console.log(`\nchecked=${checked} depositsSeen=${deposits}`);
}

main().catch((e) => {
	console.error('FATAL', e);
	process.exit(1);
});
