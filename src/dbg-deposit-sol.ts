import {
	BN,
	getSpotMarketPublicKey,
} from '@drift-labs/sdk';
import {
	createAssociatedTokenAccountIdempotent,
	createSyncNativeInstruction,
	getAssociatedTokenAddressSync,
	NATIVE_MINT,
} from '@solana/spl-token';
import { LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction } from '@solana/web3.js';
import { makeConnection, makeDriftClient } from './lib';

// Probe: can we deposit into spot market 1 (SOL) while market 0 (USDC)
// deposits are broken program-side? Wrap 0.2 SOL, simulate deposit(1),
// and only send if the simulation passes.
const SUB = 0;
const WRAP_AMOUNT = Math.floor(0.2 * LAMPORTS_PER_SOL);

async function main() {
	const { driftClient, keypair } = await makeDriftClient();
	const connection = makeConnection();
	const dc: any = driftClient as any;
	await driftClient.subscribe();
	await driftClient.addUser(SUB);

	// Wrap SOL into the agent's wSOL ATA (idempotent).
	const wsolAta = getAssociatedTokenAddressSync(NATIVE_MINT, keypair.publicKey);
	const ataSig = await createAssociatedTokenAccountIdempotent(
		connection, keypair, NATIVE_MINT, keypair.publicKey
	);
	console.log('wSOL ATA:', wsolAta.toBase58(), '| create tx:', ataSig);
	const wrapTx = new Transaction().add(
		SystemProgram.transfer({
			fromPubkey: keypair.publicKey,
			toPubkey: wsolAta,
			lamports: WRAP_AMOUNT,
		}),
		createSyncNativeInstruction(wsolAta)
	);
	const wrapSig = await connection.sendTransaction(wrapTx, [keypair]);
	await connection.confirmTransaction(wrapSig, 'confirmed');
	console.log('wrap 0.2 SOL tx:', wrapSig);

	// Simulate deposit into spot market 1.
	const amount = new BN(WRAP_AMOUNT);
	const depositIx: any = await dc.getDepositInstruction(amount, 1, wsolAta, SUB, false, true);
	console.log('deposit(1) ix keys:');
	depositIx.keys.forEach((k: any, i: number) => console.log(`  [${i}] ${k.pubkey.toBase58()} w=${k.isWritable}`));
	const simTx = await driftClient.buildTransaction([depositIx]);
	const sim: any = await (connection as any).simulateTransaction(simTx, {
		sigVerify: false,
		replaceRecentBlockhash: true,
	});
	console.log('deposit(1) simulation err:', JSON.stringify(sim.value.err));
	if (sim.value.err) {
		for (const l of (sim.value.logs ?? []).slice(-12)) console.log(l);
		console.log('RESULT: spot market 1 deposit ALSO broken in simulation.');
	} else {
		console.log('RESULT: deposit(1) simulation PASSED — sending for real.');
		const sig = await driftClient.deposit(amount, 1, wsolAta, SUB);
		console.log('deposit(1) tx:', sig);
	}
	await driftClient.unsubscribe();
	console.log('DONE');
}

main().catch((e) => {
	console.error('FATAL', e);
	process.exit(1);
});
