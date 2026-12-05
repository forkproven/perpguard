import {
	BASE_PRECISION,
	BN,
	OrderType,
	PRICE_PRECISION,
	PositionDirection,
	PostOnlyParams,
	QUOTE_PRECISION,
	TokenFaucet,
	convertToNumber,
	getUserAccountPublicKeySync,
} from '@drift-labs/sdk';
import { PublicKey } from '@solana/web3.js';
import { getAccount, getAssociatedTokenAddressSync } from '@solana/spl-token';
import { makeConnection, makeDriftClient } from './lib';

// Milestone 1 trade proof, v2 — with the remaining-accounts ORDER FIX.
//
// Diagnosis (see src/dbg-deposit.ts + TRADE-PROOF.md): the Drift program
// deployed on devnet loads remaining accounts in PHASES (load_maps):
// spot markets first, then perp markets, then oracles. SpotMarketMap::load
// stops at the first account whose discriminator is not a spot market.
// SDK 2.156.0's getRemainingAccounts returns ORACLES FIRST, so the program
// sees an empty spot market map and deposit reverts with 6087
// SpotMarketNotFound (user.rs:694). The account SET is correct; only the
// ORDER is wrong. Fix: reorder getRemainingAccounts output to
// [spot markets, perp markets, oracles, anything else] — same accounts,
// same flags, program-expected order. Applied as a local patch here; the
// pinned SDK itself is untouched.
const FAUCET_PROGRAM_ID = new PublicKey('V4v1mQiAdLz4qwckEb45WqHYceYizoib39cDBHSWfaB');
const USDC_MINT = new PublicKey('8zGuJQqwhZafTah7Uc7Z4tXRnguqkn5KLFAP8oV6PHe2');
const AMOUNT = new BN(1000).mul(QUOTE_PRECISION); // 1,000 USDC
const SUB = 0;

const sigs: Record<string, string> = {};

function patchRemainingAccountsOrder(driftClient: any) {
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
	driftClient.getRemainingAccounts = (params: any) => {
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
	console.log(
		`Remaining-accounts order patch installed (spot set=${spotPks.size}, perp set=${perpPks.size}, oracle set=${oraclePks.size}).`
	);
}

async function main() {
	const { driftClient, keypair } = await makeDriftClient();
	const connection = makeConnection();
	const dc: any = driftClient as any;
	console.log('Agent public key:', keypair.publicKey.toBase58());
	const solBal = await connection.getBalance(keypair.publicKey);
	console.log('SOL balance:', solBal / 1e9);
	if (solBal === 0) throw new Error('Agent has 0 SOL — fund devnet SOL first.');

	await driftClient.subscribe();
	console.log('DriftClient subscribed (devnet). Program:', driftClient.program.programId.toBase58());
	patchRemainingAccountsOrder(dc);

	const userPk = getUserAccountPublicKeySync(driftClient.program.programId, keypair.publicKey, SUB);
	console.log('Drift user account:', userPk.toBase58());

	// --- Step 1 (split flow): initialize user stats + user account ONLY ---
	if (!(await connection.getAccountInfo(userPk))) {
		const [sig] = await driftClient.initializeUserAccount(SUB, 'PerpGuardAgent');
		sigs.initializeUserAccount = sig;
		console.log('initializeUserAccount tx:', sig);
	} else {
		console.log('User account already exists — skipping init.');
	}
	await driftClient.addUser(SUB);

	// --- Step 2 (split flow): faucet-mint USDC to the agent ATA ---
	const ataPk = getAssociatedTokenAddressSync(USDC_MINT, keypair.publicKey);
	let ataBalance = new BN(0);
	try {
		const acct = await getAccount(connection, ataPk);
		ataBalance = new BN(acct.amount.toString());
	} catch {
		/* ATA does not exist yet */
	}
	console.log('USDC ATA:', ataPk.toBase58(), '| balance:', ataBalance.toString());
	if (ataBalance.lt(AMOUNT)) {
		const faucet = new TokenFaucet(connection, driftClient.wallet, FAUCET_PROGRAM_ID, USDC_MINT);
		const [, sig] = await faucet.createAssociatedTokenAccountAndMintTo(keypair.publicKey, AMOUNT);
		sigs.faucetMint = sig;
		console.log('faucet createAssociatedTokenAccountAndMintTo tx:', sig);
		const acct = await getAccount(connection, ataPk);
		console.log('USDC ATA balance after mint:', acct.amount.toString());
	}

	// --- Step 3: deposit — first SIMULATE the patched composition, then send ---
	const fetchUser = () => driftClient.program.account.user.fetch(userPk);
	let userAcct: any = await fetchUser();
	const spotBefore = userAcct.spotPositions.find((p: any) => p.marketIndex === 0);
	console.log('Spot position market 0 before deposit: scaledBalance =', spotBefore?.scaledBalance?.toString() ?? 'none');

	const depositIx: any = await dc.getDepositInstruction(AMOUNT, 0, ataPk, SUB, false, true);
	const namedCount = 7; // SDK 2.156.0 IDL deposit named accounts
	console.log('Patched deposit ix remaining accounts (in order):');
	depositIx.keys.slice(namedCount).forEach((k: any, i: number) =>
		console.log(`  remaining[${i}]: ${k.pubkey.toBase58()} writable=${k.isWritable}`)
	);
	const simTx = await driftClient.buildTransaction([depositIx]);
	const sim: any = await (connection as any).simulateTransaction(simTx, {
		sigVerify: false,
		replaceRecentBlockhash: true,
	});
	console.log('Deposit simulation err:', JSON.stringify(sim.value.err));
	if (sim.value.err) {
		console.log('--- simulation logs (last 30) ---');
		for (const l of (sim.value.logs ?? []).slice(-30)) console.log(l);
		throw new Error('Patched deposit still fails simulation — aborting before send.');
	}
	console.log('Deposit simulation PASSED — sending for real.');
	sigs.deposit = await driftClient.deposit(AMOUNT, 0, ataPk, SUB);
	console.log('deposit tx:', sigs.deposit);

	await new Promise((r) => setTimeout(r, 3000));
	userAcct = await fetchUser();
	const spotAfter = userAcct.spotPositions.find(
		(p: any) => p.marketIndex === 0 && p.scaledBalance && !p.scaledBalance.isZero()
	);
	console.log('Spot position market 0 after deposit: scaledBalance =', spotAfter?.scaledBalance?.toString() ?? 'none');
	if (!spotAfter) throw new Error('Deposit landed but no spot balance on user account.');

	// --- Step 4: place limit LONG 0.1 SOL @ 50% of oracle ---
	const oracle = driftClient.getOracleDataForPerpMarket(0);
	const oracleUsd = convertToNumber(oracle.price, PRICE_PRECISION);
	const limitUsd = Math.floor(oracleUsd * 0.5 * 100) / 100;
	console.log('Oracle SOL price (USD):', oracleUsd);
	console.log('Placing limit LONG 0.1 SOL @', limitUsd, 'USD (userOrderId 77)');
	sigs.placeOrder = await driftClient.placePerpOrder({
		orderType: OrderType.LIMIT,
		marketIndex: 0,
		direction: PositionDirection.LONG,
		baseAssetAmount: driftClient.convertToPerpPrecision(0.1),
		price: driftClient.convertToPricePrecision(limitUsd),
		postOnly: PostOnlyParams.NONE,
		userOrderId: 77,
	});
	console.log('placePerpOrder tx:', sigs.placeOrder);

	// --- Step 5: read the order back from chain ---
	await new Promise((r) => setTimeout(r, 3000));
	userAcct = await fetchUser();
	const openOrders = userAcct.orders.filter((o: any) => 'open' in o.status);
	console.log('Open orders read back from chain:', openOrders.length);
	for (const o of openOrders) {
		console.log(
			'  orderId:', o.orderId,
			'| userOrderId:', o.userOrderId,
			'| direction:', JSON.stringify(o.direction),
			'| price USD:', convertToNumber(o.price, PRICE_PRECISION),
			'| base amount SOL:', convertToNumber(o.baseAssetAmount, BASE_PRECISION),
			'| marketIndex:', o.marketIndex,
			'| orderType:', JSON.stringify(o.orderType)
		);
	}
	if (openOrders.length === 0) throw new Error('Order NOT found on-chain after placement.');
	const target = openOrders.find((o: any) => o.userOrderId === 77) ?? openOrders[0];

	// --- Step 6: cancel and verify the book is empty ---
	sigs.cancelOrder = await driftClient.cancelOrder(target.orderId);
	console.log('cancelOrder tx:', sigs.cancelOrder);
	await new Promise((r) => setTimeout(r, 3000));
	userAcct = await fetchUser();
	const remaining = userAcct.orders.filter((o: any) => 'open' in o.status);
	console.log('Open orders after cancel:', remaining.length);
	if (remaining.length !== 0) throw new Error('Orders still open after cancel.');

	await driftClient.unsubscribe();
	console.log('\n=== TRADE PROOF COMPLETE — tx signatures ===');
	for (const [k, v] of Object.entries(sigs)) console.log(`${k}: ${v}`);
	console.log('DONE');
}

main().catch((e) => {
	console.error('FATAL', e);
	process.exit(1);
});
