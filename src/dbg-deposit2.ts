import {
	BN,
	QUOTE_PRECISION,
	getSpotMarketPublicKey,
	getUserAccountPublicKeySync,
} from '@drift-labs/sdk';
import { PublicKey } from '@solana/web3.js';
import { getAssociatedTokenAddressSync, TOKEN_PROGRAM_ID } from '@solana/spl-token';
import { loadAgentKeypair, makeConnection, makeDriftClient } from './lib';

// Matrix probe: try many deposit remaining-account compositions in
// simulation only, and report which (if any) passes. Also dumps facts
// about the spot-0 oracle account and the SDK-decoded marketIndex.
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
	console.log('spot0 SDK-decoded marketIndex:', spot0.marketIndex);
	console.log('spot0 oracle:', spot0.oracle.toBase58(), '| oracleSource:', JSON.stringify(spot0.oracleSource));
	console.log('spot0 mint:', spot0.mint.toBase58(), '| vault:', spot0.vault.toBase58());
	console.log('spot0 poolId:', spot0.poolId);

	const oracleInfo = await connection.getAccountInfo(spot0.oracle);
	console.log(
		'oracle account owner:', oracleInfo?.owner.toBase58(),
		'| data len:', oracleInfo?.data.length,
		'| disc:', oracleInfo ? Buffer.from(oracleInfo.data.slice(0, 8)).toString('hex') : 'n/a'
	);

	const userPk = getUserAccountPublicKeySync(programId, kp.publicKey, SUB);
	const userAcct: any = await driftClient.program.account.user.fetch(userPk);
	console.log('user poolId:', userAcct.poolId, '| authority:', userAcct.authority.toBase58());

	const statePk = await dc.getStatePublicKey();
	const userStatsPk = dc.getUserStatsAccountPublicKey();
	const ataPk = getAssociatedTokenAddressSync(USDC_MINT, kp.publicKey);

	const meta = (pubkey: PublicKey, isWritable: boolean) => ({ pubkey, isSigner: false, isWritable });
	const named = {
		state: statePk,
		user: userPk,
		userStats: userStatsPk,
		authority: kp.publicKey,
		spotMarketVault: spot0.vault,
		userTokenAccount: ataPk,
		tokenProgram: TOKEN_PROGRAM_ID,
	};

	const variants: Record<string, any[]> = {
		'A [oracle, spot] (SDK original)': [meta(spot0.oracle, false), meta(spot0Pk, true)],
		'B [spot, oracle]': [meta(spot0Pk, true), meta(spot0.oracle, false)],
		'C [spot] only': [meta(spot0Pk, true)],
		'D [oracle] only': [meta(spot0.oracle, false)],
		'E [spot, oracle, mint]': [meta(spot0Pk, true), meta(spot0.oracle, false), meta(USDC_MINT, false)],
		'F [oracle, spot, mint]': [meta(spot0.oracle, false), meta(spot0Pk, true), meta(USDC_MINT, false)],
		'G [] empty': [],
		'H [mint, oracle, spot]': [meta(USDC_MINT, false), meta(spot0.oracle, false), meta(spot0Pk, true)],
		'I [spot, mint, oracle]': [meta(spot0Pk, true), meta(USDC_MINT, false), meta(spot0.oracle, false)],
	};

	for (const [label, remainingAccounts] of Object.entries(variants)) {
		const ix = await driftClient.program.instruction.deposit(0, AMOUNT, false, {
			accounts: named,
			remainingAccounts,
		});
		const tx = await driftClient.buildTransaction([ix]);
		const sim: any = await (connection as any).simulateTransaction(tx, {
			sigVerify: false,
			replaceRecentBlockhash: true,
		});
		const err = JSON.stringify(sim.value.err);
		console.log(`\n${label} -> err: ${err}`);
		if (sim.value.err) {
			const logs: string[] = sim.value.logs ?? [];
			const interesting = logs.filter((l) => l.includes('spot market') || l.includes('Error') || l.includes('failed'));
			for (const l of interesting) console.log('   ', l);
		} else {
			console.log('    *** SIMULATION PASSED *** units:', sim.value.unitsConsumed);
		}
	}

	await driftClient.unsubscribe();
	console.log('\nDONE');
}

main().catch((e) => {
	console.error('FATAL', e);
	process.exit(1);
});
