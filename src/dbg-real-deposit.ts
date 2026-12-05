import {
	BN,
	QUOTE_PRECISION,
	getUserAccountPublicKeySync,
} from '@drift-labs/sdk';
import { getAssociatedTokenAddressSync } from '@solana/spl-token';
import { PublicKey } from '@solana/web3.js';
import { makeConnection, makeDriftClient } from './lib';

// Decisive test: send the SDK-standard deposit FOR REAL (devnet).
// All failures so far were in simulation; if the real send lands, the
// blocker was a simulation artifact.
const USDC_MINT = new PublicKey('8zGuJQqwhZafTah7Uc7Z4tXRnguqkn5KLFAP8oV6PHe2');
const AMOUNT = new BN(1000).mul(QUOTE_PRECISION);
const SUB = 0;

async function main() {
	const { driftClient, keypair } = await makeDriftClient();
	const connection = makeConnection();
	await driftClient.subscribe();
	await driftClient.addUser(SUB);
	const ataPk = getAssociatedTokenAddressSync(USDC_MINT, keypair.publicKey);
	console.log('Sending REAL deposit of 1000 USDC via SDK driftClient.deposit() ...');
	try {
		const sig = await driftClient.deposit(AMOUNT, 0, ataPk, SUB);
		console.log('DEPOSIT TX SENT:', sig);
		const st = await connection.getSignatureStatus(sig);
		console.log('status:', JSON.stringify(st.value));
	} catch (e: any) {
		console.log('DEPOSIT FAILED:', e.message ?? e);
		if (e.logs) for (const l of e.logs.slice(-15)) console.log(l);
		if (e.signature) console.log('failed tx sig:', e.signature);
	}
	const userPk = getUserAccountPublicKeySync(driftClient.program.programId, keypair.publicKey, SUB);
	const userAcct: any = await driftClient.program.account.user.fetch(userPk);
	const spot = userAcct.spotPositions.find((p: any) => p.marketIndex === 0);
	console.log('spot0 scaledBalance now:', spot?.scaledBalance?.toString() ?? 'none');
	await driftClient.unsubscribe();
	console.log('DONE');
}

main().catch((e) => {
	console.error('FATAL', e);
	process.exit(1);
});
