import { BN, DevnetSpotMarkets, TokenFaucet, Wallet } from '@drift-labs/sdk';
import { getAccount, getMint } from '@solana/spl-token';
import { PublicKey } from '@solana/web3.js';
import { loadAgentKeypair, makeConnection } from './lib';

// Milestone 1, step 3b: fund the agent with the Drift devnet quote asset
// (spot market 0 mint — USDC in the classic devnet deployment) via the Drift
// TokenFaucet program.
// NOTE: the mint_to_user transaction is paid by the agent wallet, so the
// agent must hold devnet SOL first (see fund-sol.ts).
const FAUCET_PROGRAM_ID = new PublicKey('V4v1mQiAdLz4qwckEb45WqHYceYizoib39cDBHSWfaB');
const AMOUNT = new BN(1000_000_000); // 1,000 USDC at 6 decimals

async function main() {
	const kp = loadAgentKeypair();
	const connection = makeConnection();
	const wallet = new Wallet(kp);
	console.log('Agent public key:', kp.publicKey.toBase58());

	const quoteCfg = DevnetSpotMarkets.find((m) => m.marketIndex === 0);
	if (!quoteCfg) throw new Error('No devnet spot market 0 in SDK config');
	const mint = new PublicKey(quoteCfg.mint);
	console.log('Quote asset symbol (SDK devnet config):', quoteCfg.symbol);
	console.log('Quote mint:', mint.toBase58());

	const mintInfo = await getMint(connection, mint);
	console.log('Mint decimals:', mintInfo.decimals);
	console.log('Mint authority:', mintInfo.mintAuthority?.toBase58() ?? 'none');

	const faucet = new TokenFaucet(connection, wallet, FAUCET_PROGRAM_ID, mint);
	const [configPk] = await faucet.getFaucetConfigPublicKeyAndNonce();
	console.log('Faucet config account:', configPk.toBase58());
	const configInfo = await connection.getAccountInfo(configPk);
	if (!configInfo) {
		throw new Error(
			'Faucet config account does NOT exist on devnet for this mint — faucet route unavailable for this deployment.'
		);
	}
	console.log('Faucet config exists on-chain, owner:', configInfo.owner.toBase58());

	const [tokenAccount, sig] = await faucet.createAssociatedTokenAccountAndMintTo(
		kp.publicKey,
		AMOUNT
	);
	console.log('Mint-to-user tx:', sig);
	console.log('Agent token account:', tokenAccount.toBase58());

	const acct = await getAccount(connection, tokenAccount);
	console.log('Quote balance after:', acct.amount.toString(), 'base units');
}

main().catch((e) => {
	console.error('FATAL', (e as Error).message);
	process.exit(1);
});
