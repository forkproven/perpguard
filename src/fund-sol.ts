import { LAMPORTS_PER_SOL } from '@solana/web3.js';
import { loadAgentKeypair, makeConnection } from './lib';

async function main() {
	const kp = loadAgentKeypair();
	const connection = makeConnection();
	console.log('Agent public key:', kp.publicKey.toBase58());

	const before = await connection.getBalance(kp.publicKey);
	console.log('Balance before:', before / LAMPORTS_PER_SOL, 'SOL');

	if (before < 1.5 * LAMPORTS_PER_SOL) {
		for (let i = 0; i < 3 && (await connection.getBalance(kp.publicKey)) < 1.5 * LAMPORTS_PER_SOL; i++) {
			try {
				const sig = await connection.requestAirdrop(kp.publicKey, 2 * LAMPORTS_PER_SOL);
				const latest = await connection.getLatestBlockhash();
				await connection.confirmTransaction({ signature: sig, ...latest }, 'confirmed');
				console.log(`Airdrop ${i + 1} confirmed:`, sig);
			} catch (e) {
				console.log(`Airdrop ${i + 1} failed:`, (e as Error).message);
				await new Promise((r) => setTimeout(r, 5000));
			}
		}
	}

	const after = await connection.getBalance(kp.publicKey);
	console.log('Balance after:', after / LAMPORTS_PER_SOL, 'SOL');
}

main().catch((e) => {
	console.error('FATAL', e);
	process.exit(1);
});
