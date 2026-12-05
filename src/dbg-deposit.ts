import {
	BN,
	QUOTE_PRECISION,
	TokenFaucet,
	getSpotMarketPublicKey,
	getUserAccountPublicKeySync,
	getUserStatsAccountPublicKey,
} from '@drift-labs/sdk';
import { PublicKey, Transaction, VersionedTransaction } from '@solana/web3.js';
import { getAssociatedTokenAddressSync } from '@solana/spl-token';
import { loadAgentKeypair, makeConnection, makeDriftClient } from './lib';

// Diagnosis for the devnet deposit blocker (Anchor 6087 SpotMarketNotFound).
// Builds the EXACT instructions initializeUserAccountForDevnet builds,
// dumps every account key, and simulates the full onboarding tx WITHOUT
// sending it. Read-only except simulation.
const FAUCET_PROGRAM_ID = new PublicKey('V4v1mQiAdLz4qwckEb45WqHYceYizoib39cDBHSWfaB');
const USDC_MINT = new PublicKey('8zGuJQqwhZafTah7Uc7Z4tXRnguqkn5KLFAP8oV6PHe2');
const AMOUNT = new BN(1000).mul(QUOTE_PRECISION);
const SUB = 0;

function dumpIx(label: string, ix: any, namedLabels?: string[]) {
	console.log(`--- ${label} ---`);
	console.log('  programId:', ix.programId.toBase58());
	console.log('  data len:', ix.data.length, 'discriminator:', Buffer.from(ix.data.slice(0, 8)).toString('hex'));
	ix.keys.forEach((k: any, i: number) => {
		const tag = namedLabels && i < namedLabels.length ? namedLabels[i] : `remaining[${i - (namedLabels?.length ?? 0)}]`;
		console.log(
			`  key[${i}] (${tag}): ${k.pubkey.toBase58()} signer=${k.isSigner} writable=${k.isWritable}`
		);
	});
}

async function main() {
	const kp = loadAgentKeypair();
	const connection = makeConnection();
	console.log('Agent:', kp.publicKey.toBase58());
	console.log('SOL balance:', (await connection.getBalance(kp.publicKey)) / 1e9);

	const { driftClient } = await makeDriftClient();
	const programId = driftClient.program.programId;
	console.log('Drift program:', programId.toBase58());

	const userStatsPk = await getUserStatsAccountPublicKey(programId, kp.publicKey);
	const userPk = getUserAccountPublicKeySync(programId, kp.publicKey, SUB);
	const ataPk = getAssociatedTokenAddressSync(USDC_MINT, kp.publicKey);
	console.log('UserStats PDA:', userStatsPk.toBase58(), 'exists:', !!(await connection.getAccountInfo(userStatsPk)));
	console.log('User PDA:', userPk.toBase58(), 'exists:', !!(await connection.getAccountInfo(userPk)));
	const ataInfo = await connection.getAccountInfo(ataPk);
	console.log('USDC ATA:', ataPk.toBase58(), 'exists:', !!ataInfo);

	await driftClient.subscribe();
	console.log('DriftClient subscribed.');

	// --- Spot market 0: client cache vs on-chain PDA truth ---
	const pdaSpot0 = await getSpotMarketPublicKey(programId, 0);
	console.log('\n=== SPOT MARKET 0 ===');
	console.log('PDA-derived address:', pdaSpot0.toBase58());
	const cached = driftClient.getSpotMarketAccount(0);
	console.log('Client cache pubkey:', cached.pubkey.toBase58(), ' MATCHES PDA:', cached.pubkey.equals(pdaSpot0));
	console.log('Client cache mint:', cached.mint.toBase58());
	console.log('Client cache vault:', cached.vault.toBase58());
	console.log('Client cache oracle:', (cached as any).oracle?.toBase58?.() ?? String((cached as any).oracle));
	const onchain: any = await driftClient.program.account.spotMarket.fetch(pdaSpot0);
	console.log('On-chain mint:', onchain.mint.toBase58());
	console.log('On-chain vault:', onchain.vault.toBase58());
	console.log('On-chain oracle:', onchain.oracle.toBase58());
	console.log('Mint cache==onchain:', cached.mint.equals(onchain.mint), '| Vault cache==onchain:', cached.vault.equals(onchain.vault));

	// --- Build the deposit ix exactly as initializeUserAccountForDevnet does ---
	const faucet = new TokenFaucet(connection, driftClient.wallet, FAUCET_PROGRAM_ID, USDC_MINT);
	const [ataFromFaucet, createAtaIx, mintToIx] =
		await faucet.createAssociatedTokenAccountAndMintToInstructions(kp.publicKey, AMOUNT);
	console.log('\nFaucet ATA:', ataFromFaucet.toBase58(), '== standard ATA:', ataFromFaucet.equals(ataPk));

	const depositIx: any = await (driftClient as any).getDepositInstruction(
		AMOUNT, 0, ataFromFaucet, SUB, false, false // userInitialized=false, same as devnet onboarding
	);
	// Decode deposit args from ix data: disc(8) + marketIndex u16 + amount u64 + reduceOnly u8
	const d = Buffer.from(depositIx.data);
	console.log('\nDeposit ix args decoded: marketIndex =', d.readUInt16LE(8),
		'| amount =', d.readBigUInt64LE(10).toString(), '| reduceOnly =', d[18] === 1);
	dumpIx('DEPOSIT IX (userInitialized=false)', depositIx, [
		'state', 'spotMarket', 'spotMarketVault', 'user', 'userStats', 'userTokenAccount', 'authority', 'tokenProgram',
	]);

	// What SHOULD remaining accounts contain for a fresh-user deposit of market 0?
	console.log('\nExpected remaining accounts for deposit(market 0, fresh user):');
	console.log('  spot market 0 acct (writable):', pdaSpot0.toBase58());
	console.log('  spot market 0 oracle (readonly):', onchain.oracle.toBase58());
	console.log('  spot market 0 mint (readonly, added by addTokenMintToRemainingAccounts):', onchain.mint.toBase58());

	// --- Reconstruct the full onboarding tx and simulate it ---
	const [initIxs] = await driftClient.getInitializeUserAccountIxs(SUB, 'PerpGuardAgent');
	console.log('\ngetInitializeUserAccountIxs produced', initIxs.length, 'ix(s) (stats ix included only if stats missing)');
	const allIxs = [createAtaIx, mintToIx, ...initIxs, depositIx];
	const tx = await driftClient.buildTransaction(allIxs);
	console.log('Built tx type:', tx instanceof VersionedTransaction ? 'VersionedTransaction' : 'legacy Transaction');

	const sim: any = await (connection as any).simulateTransaction(tx, { sigVerify: false, replaceRecentBlockhash: true });
	console.log('\n=== SIMULATION RESULT ===');
	console.log('err:', JSON.stringify(sim.value.err));
	console.log('unitsConsumed:', sim.value.unitsConsumed);
	const logs: string[] = sim.value.logs ?? [];
	console.log('--- logs (last 45 lines) ---');
	for (const l of logs.slice(-45)) console.log(l);

	await driftClient.unsubscribe();
	console.log('\nDONE');
}

main().catch((e) => {
	console.error('FATAL', e);
	process.exit(1);
});
