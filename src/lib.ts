// Shared setup for all PerpGuard scripts.
// MUST be imported before any network code runs: it routes all HTTP(S) and
// WebSocket traffic through the local proxy (direct egress is blocked here).
process.env.GLOBAL_AGENT_HTTP_PROXY =
	process.env.GLOBAL_AGENT_HTTP_PROXY || 'http://127.0.0.1:18080';
// eslint-disable-next-line @typescript-eslint/no-var-requires
require('global-agent').bootstrap();

import * as fs from 'fs';
import * as path from 'path';
import { Connection, Keypair, PublicKey } from '@solana/web3.js';
import {
	DevnetPerpMarkets,
	DevnetSpotMarkets,
	DriftClient,
	Wallet,
} from '@drift-labs/sdk';

export const DEVNET_RPC = 'https://api.devnet.solana.com';
export const KEYPAIR_PATH = path.join(__dirname, '..', '.keys', 'agent-devnet.json');

export function loadAgentKeypair(): Keypair {
	const raw = JSON.parse(fs.readFileSync(KEYPAIR_PATH, 'utf8'));
	return Keypair.fromSecretKey(Uint8Array.from(raw));
}

export function makeConnection(): Connection {
	return new Connection(DEVNET_RPC, 'confirmed');
}

export async function makeDriftClient(): Promise<{ driftClient: DriftClient; keypair: Keypair }> {
	const keypair = loadAgentKeypair();
	const connection = makeConnection();
	const wallet = new Wallet(keypair);
	// Pass explicit market/oracle lists: the devnet program hosts market
	// accounts this SDK beta cannot decode, so the default
	// find-all-markets subscription path crashes. The SDK devnet config
	// lists exactly the markets we need (perp 0; spot 0,1).
	const oracleMap = new Map<string, { publicKey: PublicKey; source: any }>();
	for (const m of [...DevnetPerpMarkets, ...DevnetSpotMarkets]) {
		const oracle = (m as any).oracle as PublicKey;
		const source = (m as any).oracleSource;
		oracleMap.set(oracle.toBase58() + JSON.stringify(source), {
			publicKey: oracle,
			source,
		});
	}
	const driftClient = new DriftClient({
		connection,
		wallet,
		env: 'devnet',
		perpMarketIndexes: DevnetPerpMarkets.map((m) => m.marketIndex),
		spotMarketIndexes: DevnetSpotMarkets.map((m) => m.marketIndex),
		oracleInfos: Array.from(oracleMap.values()),
	});
	return { driftClient, keypair };
}
