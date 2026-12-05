import { BN, QUOTE_PRECISION, getUserAccountPublicKeySync } from '@drift-labs/sdk';
import { PublicKey } from '@solana/web3.js';
import { getAssociatedTokenAddressSync } from '@solana/spl-token';
import { makeConnection, makeDriftClient } from './lib';

// DAILY SIMULATED-DEPOSIT CHECK (see TRADE-PROOF.md, "Next hypotheses" #3).
// Builds the deposit instruction for spot market 0 and SIMULATES it only —
// nothing is ever sent by this script. Two compositions are simulated:
// (a) the SDK 2.156.0 default remaining-accounts order, and
// (b) the spot-first patched order used by trade-proof-v2.
// Verdict: if either simulation returns err=null, the venue's deposit
// handler has healed and `npm run trade-proof-v2` can run for real.
// If both revert with 6087 SpotMarketNotFound, the venue is still broken.
const USDC_MINT = new PublicKey('8zGuJQqwhZafTah7Uc7Z4tXRnguqkn5KLFAP8oV6PHe2');
const AMOUNT = new BN(100).mul(QUOTE_PRECISION); // 100 USDC — simulation only
const SUB = 0;

async function simulateDeposit(
	driftClient: any,
	connection: any,
	ataPk: PublicKey,
	label: string
) {
	const depositIx: any = await driftClient.getDepositInstruction(AMOUNT, 0, ataPk, SUB, false, true);
	const simTx = await driftClient.buildTransaction([depositIx]);
	const sim: any = await (connection as any).simulateTransaction(simTx, {
		sigVerify: false,
		replaceRecentBlockhash: true,
	});
	const err = sim.value.err;
	const logs: string[] = sim.value.logs ?? [];
	const key = logs.filter(
		(l) => l.includes('spot market') || l.includes('SpotMarketNotFound') || l.includes('Error')
	);
	console.log(`[${label}] simulation err:`, JSON.stringify(err));
	for (const l of key) console.log(`[${label}] log:`, l);
	return err;
}

async function main() {
	const { driftClient, keypair } = await makeDriftClient();
	const connection = makeConnection();
	const dc: any = driftClient as any;
	console.log('Agent public key:', keypair.publicKey.toBase58());
	console.log('Date (UTC):', new Date().toISOString());

	await driftClient.subscribe();
	console.log('DriftClient subscribed (devnet). Program:', driftClient.program.programId.toBase58());

	const userPk = getUserAccountPublicKeySync(driftClient.program.programId, keypair.publicKey, SUB);
	const userInfo = await connection.getAccountInfo(userPk);
	console.log('User account exists:', !!userInfo, userPk.toBase58());

	const ataPk = getAssociatedTokenAddressSync(USDC_MINT, keypair.publicKey);

	// (a) SDK default composition
	const errDefault = await simulateDeposit(dc, connection, ataPk, 'sdk-default');

	// (b) spot-first patched composition (same patch as trade-proof-v2)
	const spotPks = new Set<string>();
	const perpPks = new Set<string>();
	const oraclePks = new Set<string>();
	for (const m of driftClient.getSpotMarketAccounts()) {
		spotPks.add(m.pubkey.toBase58());
		if (m.oracle && !m.oracle.equals(PublicKey.default)) oraclePks.add(m.oracle.toBase58());
	}
	for (const m of driftClient.getPerpMarketAccounts()) {
		perpPks.add(m.pubkey.toBase58());
		if (m.amm?.oracle) oraclePks.add(m.amm.oracle.toBase58());
	}
	const orig = driftClient.getRemainingAccounts.bind(driftClient);
	dc.getRemainingAccounts = (params: any) => {
		const metas = orig(params);
		const rank = (pk: PublicKey) => {
			const s = pk.toBase58();
			if (spotPks.has(s)) return 0;
			if (perpPks.has(s)) return 1;
			if (oraclePks.has(s)) return 2;
			return 3;
		};
		return metas
			.map((m: any, i: number) => ({ m, i }))
			.sort((a: any, b: any) => rank(a.m.pubkey) - rank(b.m.pubkey) || a.i - b.i)
			.map((x: any) => x.m);
	};
	const errPatched = await simulateDeposit(dc, connection, ataPk, 'patched-order');

	await driftClient.unsubscribe();

	const healed = errDefault === null || errPatched === null;
	console.log('\n=== VERDICT:', healed ? 'VENUE HEALED — a simulated deposit passed' : 'VENUE STILL BROKEN — both compositions revert', '===');
}

main().catch((e) => {
	console.error('FATAL', e);
	process.exit(1);
});
