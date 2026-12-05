import { makeConnection } from './lib';

// Dump the three known deposit txs defensively: full account lists + logs.
const PROGRAM = 'dRiftyHA39MWEi3m9aunc5MzRF1JYuBsbn6VPcn33UH';
const SIGS = [
	'5hhLgykis5xo7WzDYdWM3FafX3hLE1Uho4BHrewCyFNs3wxE5vhrL9e8Sv8ZLWPYQpEWbTw9s1s1YSbEFstciVU1', // SUCCESS slot 457222985
	'3HMpFGNk5LnFDxgRmDDVdwy8gUaxnWgqqxwRHrZwns4M8jufN5pRzja66gxSpfY8Ppaj4JGiQ8Y3aFDvqQN6Waax', // FAIL slot 465516700
	'wWJqQzxF5RWFPojAB3f6WutEkcV6qjF6vyqhgrZCmLsgLknkKwCzoXHEsXJMMp78qghdMrnKuUjDkePDhkW23JM', // FAIL slot 465517231
];

async function main() {
	const connection = makeConnection();
	for (const sig of SIGS) {
		console.log(`\n######## ${sig} ########`);
		const tx: any = await connection.getTransaction(sig, {
			maxSupportedTransactionVersion: 0,
			encoding: 'json',
		});
		if (!tx) {
			console.log('not found');
			continue;
		}
		console.log('slot:', tx.slot, '| err:', JSON.stringify(tx.meta?.err));
		const msg = tx.transaction?.message ?? {};
		const rawKeys: any[] = msg.accountKeys ?? [];
		const staticKeys: string[] = rawKeys.map((k: any) => (typeof k === 'string' ? k : k?.pubkey ?? '?'));
		const loaded = tx.meta?.loadedAddresses ?? { writable: [], readonly: [] };
		const allKeys = [...staticKeys, ...(loaded.writable ?? []), ...(loaded.readonly ?? [])];
		const ixs: any[] = msg.instructions ?? [];
		console.log('outer instructions:', ixs.length);
		ixs.forEach((ix: any, n: number) => {
			const prog = allKeys[ix.programIdIndex];
			const data = ix.data ? Buffer.from(ix.data, 'base64') : Buffer.alloc(0);
			console.log(` ix[${n}] program=${prog} disc=${data.slice(0, 8).toString('hex')} accounts=${(ix.accounts ?? []).length}`);
			if (prog === PROGRAM) {
				(ix.accounts ?? []).forEach((ai: number, i: number) => console.log(`    [${i}] ${allKeys[ai]}`));
			}
		});
		// inner instructions (CPI) — deposit might be via a router program
		const inner = tx.meta?.innerInstructions ?? [];
		for (const group of inner) {
			for (const ix of group.instructions ?? []) {
				const prog = allKeys[ix.programIdIndex];
				if (prog !== PROGRAM) continue;
				const data = ix.data ? Buffer.from(ix.data, 'base64') : Buffer.alloc(0);
				console.log(` INNER ix (outer ${group.index}) disc=${data.slice(0, 8).toString('hex')} accounts=${(ix.accounts ?? []).length}`);
				(ix.accounts ?? []).forEach((ai: number, i: number) => console.log(`    [${i}] ${allKeys[ai]}`));
			}
		}
		const logs: string[] = tx.meta?.logMessages ?? [];
		for (const l of logs.filter((x) => x.includes('Deposit') || x.includes('spot market') || x.includes('failed') || x.includes('Error'))) {
			console.log('  log:', l);
		}
	}
}

main().catch((e) => {
	console.error('FATAL', e);
	process.exit(1);
});
