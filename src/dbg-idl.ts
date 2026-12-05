import { AnchorProvider, Program, Wallet } from '@coral-xyz/anchor';
import { loadAgentKeypair, makeConnection } from './lib';

// Fetch the ON-CHAIN IDL of the deployed devnet Drift program (if the
// deployer uploaded one) and print its deposit instruction definition.
async function main() {
	const kp = loadAgentKeypair();
	const connection = makeConnection();
	const provider = new AnchorProvider(connection, new Wallet(kp), { commitment: 'confirmed' });
	const { makeDriftClient } = await import('./lib');
	const { driftClient } = await makeDriftClient();
	const programId = driftClient.program.programId;
	console.log('Program:', programId.toBase58());
	const idl: any = await (Program as any).fetchIdl(programId, provider);
	if (!idl) {
		console.log('No on-chain IDL found.');
		return;
	}
	console.log('On-chain IDL version:', idl.version, '| name:', idl.name);
	for (const ix of idl.instructions) {
		if (['deposit', 'place_perp_order', 'cancel_order'].includes(ix.name)) {
			console.log(`\nIX ${ix.name}:`);
			ix.accounts.forEach((a: any, i: number) =>
				console.log(`  [${i}] ${a.name} isMut=${a.isMut} isSigner=${a.isSigner}`)
			);
			console.log('  args:', JSON.stringify(ix.args));
		}
	}
}

main().catch((e) => {
	console.error('FATAL', e);
	process.exit(1);
});
