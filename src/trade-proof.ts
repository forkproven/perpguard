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
import { makeConnection, makeDriftClient } from './lib';

// Milestone 1, step 5: full trade proof on Drift devnet.
// - Initializes the agent's Drift user account (devnet onboarding flow:
//   user stats + user account + faucet USDC mint + deposit in one path)
// - Places ONE small limit order far below market on SOL-PERP
// - Reads the order back from the on-chain user account
// - Cancels it and verifies the book is empty again
// Requires: agent funded with devnet SOL (fees) — see fund-sol.ts.
const FAUCET_PROGRAM_ID = new PublicKey('V4v1mQiAdLz4qwckEb45WqHYceYizoib39cDBHSWfaB');
const USDC_MINT = new PublicKey('8zGuJQqwhZafTah7Uc7Z4tXRnguqkn5KLFAP8oV6PHe2');
const ONBOARD_USDC = new BN(1000).mul(QUOTE_PRECISION); // 1,000 USDC
const SUB_ACCOUNT_ID = 0;

async function main() {
	const { driftClient, keypair } = await makeDriftClient();
	const connection = makeConnection();
	console.log('Agent public key:', keypair.publicKey.toBase58());
	const solBal = await connection.getBalance(keypair.publicKey);
	console.log('SOL balance:', solBal / 1e9);
	if (solBal === 0) throw new Error('Agent has 0 SOL — fund devnet SOL first.');

	await driftClient.subscribe();
	console.log('DriftClient subscribed (devnet). Program:', driftClient.program.programId.toBase58());

	const userPk = getUserAccountPublicKeySync(
		driftClient.program.programId,
		keypair.publicKey,
		SUB_ACCOUNT_ID
	);
	console.log('Drift user account:', userPk.toBase58());
	const existing = await connection.getAccountInfo(userPk);

	if (!existing) {
		const faucet = new TokenFaucet(
			driftClient.connection,
			driftClient.wallet,
			FAUCET_PROGRAM_ID,
			USDC_MINT
		);
		const [sig, userAddress] = await driftClient.initializeUserAccountForDevnet(
			SUB_ACCOUNT_ID,
			'PerpGuardAgent',
			0,
			faucet,
			ONBOARD_USDC
		);
		console.log('initializeUserAccountForDevnet tx:', sig);
		console.log('User account created:', userAddress.toBase58());
	} else {
		console.log('User account already exists — skipping onboarding.');
	}

	await driftClient.addUser(SUB_ACCOUNT_ID);

	// Authoritative read-back of the user account straight from chain.
	const fetchUser = () => driftClient.program.account.user.fetch(userPk);
	let userAcct: any = await fetchUser();
	const spot = userAcct.spotPositions.find(
		(p: any) => p.marketIndex === 0 && p.scaledBalance && !p.scaledBalance.isZero()
	);
	console.log(
		'Spot position market 0 scaledBalance:',
		spot ? spot.scaledBalance.toString() : 'none'
	);

	// Place one small limit buy at 50% of oracle price (far from market).
	const oracle = driftClient.getOracleDataForPerpMarket(0);
	const oracleUsd = convertToNumber(oracle.price, PRICE_PRECISION);
	const limitUsd = Math.floor(oracleUsd * 0.5 * 100) / 100;
	console.log('Oracle SOL price (USD):', oracleUsd);
	console.log('Placing limit LONG 0.1 SOL @', limitUsd, 'USD (userOrderId 77)');
	const orderParams = {
		orderType: OrderType.LIMIT,
		marketIndex: 0,
		direction: PositionDirection.LONG,
		baseAssetAmount: driftClient.convertToPerpPrecision(0.1),
		price: driftClient.convertToPricePrecision(limitUsd),
		postOnly: PostOnlyParams.NONE,
		userOrderId: 77,
	};
	const placeSig = await driftClient.placePerpOrder(orderParams);
	console.log('placePerpOrder tx:', placeSig);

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
	const cancelSig = await driftClient.cancelOrder(target.orderId);
	console.log('cancelOrder tx:', cancelSig);

	await new Promise((r) => setTimeout(r, 3000));
	userAcct = await fetchUser();
	const remaining = userAcct.orders.filter((o: any) => 'open' in o.status);
	console.log('Open orders after cancel:', remaining.length);

	await driftClient.unsubscribe();
	console.log('DONE');
}

main().catch((e) => {
	console.error('FATAL', e);
	process.exit(1);
});
