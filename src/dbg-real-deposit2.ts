import {
	BN,
	QUOTE_PRECISION,
	getUserAccountPublicKeySync,
} from '@drift-labs/sdk';
import { getAssociatedTokenAddressSync } from '@solana/spl-token';
import { PublicKey, VersionedTransaction } from '@solana/web3.js';
import { makeConnection, makeDriftClient } from './lib';

// Bypass preflight entirely: build + sign + sendRawTransaction with
// skipPreflight, then read the landed transaction's logs from chain.
const USDC_MINT = new PublicKey('8zGuJQqwhZafTah7Uc7Z4tXRnguqkn5KLFAP8oV6PHe2');
const AMOUNT = new BN(1000).mul(QUOTE_PRECISION);
const SUB = 0;

async function main() {
	const { driftClient, keypair } = await makeDriftClient();
	const connection = makeConnection();
	await driftClient.subscribe();
	await driftClient.addUser(SUB);
	const ataPk = getAssociatedTokenAddressSync(USDC_MINT, keypair.publicKey);

	const ix: any = await (driftClient as any).getDepositInstruction(AMOUNT, 0, ataPk, SUB, false, true);
	const tx = await driftClient.buildTransaction([ix]);
	if (!(tx instanceof VersionedTransaction)) throw new Error('expected v0 tx');
	tx.sign([keypair]);
	const sig = await connection.sendRawTransaction(tx.serialize(), { skipPreflight: true });
	console.log('sent (skipPreflight):', sig);
	await new Promise((r) => setTimeout(r, 8000));
	const st = await connection.getSignatureStatus(sig, { searchTransactionHistory: true });
	console.log('status:', JSON.stringify(st.value));
	const landed: any = await connection.getTransaction(sig, {
		maxSupportedTransactionVersion: 0,
		encoding: 'json',
	});
	if (landed) {
		console.log('--- landed tx logs ---');
		for (const l of landed.meta?.logMessages ?? []) console.log(l);
	} else {
		console.log('tx not found yet');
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
