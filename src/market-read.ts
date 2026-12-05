import {
	PRICE_PRECISION,
	convertToNumber,
} from '@drift-labs/sdk';
import { makeDriftClient } from './lib';

// Milestone 1, step 4: Drift devnet connectivity proof.
// Read-only: subscribes to the Drift devnet program, reads the SOL-PERP
// market account and its oracle price. No SOL or signatures required.
async function main() {
	const { driftClient, keypair } = await makeDriftClient();
	console.log('Agent public key:', keypair.publicKey.toBase58());
	console.log('Drift program id:', driftClient.program.programId.toBase58());

	await driftClient.subscribe();
	console.log('DriftClient subscribed (devnet).');

	const perpMarket = driftClient.getPerpMarketAccount(0);
	if (!perpMarket) throw new Error('SOL-PERP market account not loaded');
	console.log('Perp market index: 0');
	console.log('Perp market pubkey:', perpMarket.pubkey.toBase58());
	console.log('Market name:', Buffer.from(perpMarket.name).toString().trim());
	console.log('Market status:', JSON.stringify(perpMarket.status));
	console.log('Contract type:', JSON.stringify(perpMarket.contractType));
	console.log('AMM base asset reserve:', perpMarket.amm.baseAssetReserve.toString());
	console.log('AMM quote asset reserve:', perpMarket.amm.quoteAssetReserve.toString());
	console.log('AMM sqrt k:', perpMarket.amm.sqrtK.toString());
	console.log('Initial margin ratio:', perpMarket.marginRatioInitial.toString());
	console.log('Maintenance margin ratio:', perpMarket.marginRatioMaintenance.toString());

	const oracleData = driftClient.getOracleDataForPerpMarket(0);
	console.log('Oracle pubkey:', perpMarket.amm.oracle.toBase58());
	console.log('Oracle source:', JSON.stringify(perpMarket.amm.oracleSource));
	console.log('Oracle price (USD):', convertToNumber(oracleData.price, PRICE_PRECISION));
	console.log('Oracle slot:', oracleData.slot.toString());
	console.log('Oracle confidence (USD):', convertToNumber(oracleData.confidence, PRICE_PRECISION));
	console.log('Oracle has incurred mantissa:', oracleData.hasSufficientNumberOfDataPoints);

	const spotMarket = driftClient.getSpotMarketAccount(0);
	if (!spotMarket) throw new Error('Spot market 0 not loaded');
	console.log('Quote spot market index: 0');
	console.log('Quote spot market name:', Buffer.from(spotMarket.name).toString().trim());
	console.log('Quote mint:', spotMarket.mint.toBase58());
	console.log('Quote decimals:', spotMarket.decimals);

	await driftClient.unsubscribe();
	console.log('DONE');
}

main().catch((e) => {
	console.error('FATAL', e);
	process.exit(1);
});
