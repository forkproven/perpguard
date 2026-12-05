import {
	DriftClient,
	Wallet,
	getPerpMarketPublicKeySync,
	getSpotMarketPublicKeySync,
} from '@drift-labs/sdk';
import { loadAgentKeypair, makeConnection } from './lib';

async function main() {
	const kp = loadAgentKeypair();
	const connection = makeConnection();
	const dc = new DriftClient({
		connection,
		wallet: new Wallet(kp),
		env: 'devnet',
	});
	const program = dc.program;
	const pid = program.programId;
	console.log('program:', pid.toBase58());

	const perpPk = getPerpMarketPublicKeySync(pid, 0);
	console.log('perp 0 pubkey:', perpPk.toBase58());
	const perpInfo = await connection.getAccountInfo(perpPk);
	console.log('perp 0 account exists:', !!perpInfo, 'data len:', perpInfo?.data.length);
	try {
		const m = await program.account.perpMarket.fetch(perpPk);
		console.log('perp 0 decode OK, marketIndex:', (m as any).marketIndex);
	} catch (e) {
		console.log('perp 0 decode FAILED:', (e as Error).message.slice(0, 200));
	}

	for (const idx of [0, 1]) {
		const spk = getSpotMarketPublicKeySync(pid, idx);
		const info = await connection.getAccountInfo(spk);
		console.log(`spot ${idx} pubkey:`, spk.toBase58(), 'exists:', !!info, 'len:', info?.data.length);
		try {
			const m = await program.account.spotMarket.fetch(spk);
			console.log(`spot ${idx} decode OK, mint:`, (m as any).mint.toBase58());
		} catch (e) {
			console.log(`spot ${idx} decode FAILED:`, (e as Error).message.slice(0, 200));
		}
	}
}

main().catch((e) => {
	console.error('FATAL', e);
	process.exit(1);
});
