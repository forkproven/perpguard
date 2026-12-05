import {
	BN,
	QUOTE_PRECISION,
	getSpotMarketPublicKey,
	getUserAccountPublicKeySync,
} from '@drift-labs/sdk';
import { PublicKey, VersionedTransaction } from '@solana/web3.js';
import { getAssociatedTokenAddressSync, TOKEN_PROGRAM_ID } from '@solana/spl-token';
import { loadAgentKeypair, makeConnection, makeDriftClient } from './lib';

// Verify what actually reaches the wire: dump the deposit ix keys as built,
// then decode the built v0 transaction's compiled instruction account
// indices back to pubkeys (static keys + lookup-table resolution).
const USDC_MINT = new PublicKey('8zGuJQqwhZafTah7Uc7Z4tXRnguqkn5KLFAP8oV6PHe2');
const AMOUNT = new BN(1000).mul(QUOTE_PRECISION);
const SUB = 0;

async function main() {
	const kp = loadAgentKeypair();
	const connection = makeConnection();
	const { driftClient } = await makeDriftClient();
	const dc: any = driftClient as any;
	await driftClient.subscribe();

	const programId = driftClient.program.programId;
	const spot0Pk = await getSpotMarketPublicKey(programId, 0);
	const spot0: any = await driftClient.program.account.spotMarket.fetch(spot0Pk);
	const userPk = getUserAccountPublicKeySync(programId, kp.publicKey, SUB);
	const ataPk = getAssociatedTokenAddressSync(USDC_MINT, kp.publicKey);

	const ix = await driftClient.program.instruction.deposit(0, AMOUNT, false, {
		accounts: {
			state: await dc.getStatePublicKey(),
			user: userPk,
			userStats: dc.getUserStatsAccountPublicKey(),
			authority: kp.publicKey,
			spotMarketVault: spot0.vault,
			userTokenAccount: ataPk,
			tokenProgram: TOKEN_PROGRAM_ID,
		},
		remainingAccounts: [
			{ pubkey: spot0Pk, isSigner: false, isWritable: true },
			{ pubkey: spot0.oracle, isSigner: false, isWritable: false },
		],
	});
	console.log('=== ix as built ===');
	console.log('programId:', ix.programId.toBase58());
	ix.keys.forEach((k: any, i: number) => console.log(`  [${i}] ${k.pubkey.toBase58()} w=${k.isWritable} s=${k.isSigner}`));

	const tx = await driftClient.buildTransaction([ix]);
	console.log('\ntx type:', tx instanceof VersionedTransaction ? 'v0' : 'legacy');
	if (tx instanceof VersionedTransaction) {
		const msg: any = tx.message;
		console.log('static account keys:', msg.staticAccountKeys.length);
		console.log('addressTableLookups:', JSON.stringify(msg.addressTableLookups.map((l: any) => ({
			table: l.accountKey.toBase58(),
			writable: l.writableIndexes,
			readonly: l.readonlyIndexes,
		})), null, 1));
		// Resolve lookup tables
		const lookups: Record<string, PublicKey[]> = {};
		for (const l of msg.addressTableLookups) {
			const alt = await connection.getAddressLookupTable(l.accountKey);
			lookups[l.accountKey.toBase58()] = alt.value ? alt.value.state.addresses : [];
			console.log('ALT', l.accountKey.toBase58(), 'exists on devnet:', !!alt.value, '| entries:', alt.value?.state.addresses.length ?? 0);
		}
		const resolve = (idx: number): string => {
			const numStatic = msg.staticAccountKeys.length;
			if (idx < numStatic) return msg.staticAccountKeys[idx].toBase58();
			let j = idx - numStatic;
			for (const l of msg.addressTableLookups) {
				const addrs = lookups[l.accountKey.toBase58()];
				if (j < l.writableIndexes.length) return addrs[l.writableIndexes[j]].toBase58() + ' (via ALT writable)';
				j -= l.writableIndexes.length;
				if (j < l.readonlyIndexes.length) return addrs[l.readonlyIndexes[j]].toBase58() + ' (via ALT readonly)';
				j -= l.readonlyIndexes.length;
			}
			return 'UNRESOLVED';
		};
		msg.compiledInstructions.forEach((ci: any, n: number) => {
			const prog = resolve(ci.programIdIndex);
			console.log(`\ncompiled ix[${n}] program=${prog}`);
			ci.accountKeyIndexes.forEach((ai: number, k: number) => console.log(`   key[${k}] -> ${resolve(ai)}`));
		});
	}
	await driftClient.unsubscribe();
	console.log('\nDONE');
}

main().catch((e) => {
	console.error('FATAL', e);
	process.exit(1);
});
