import * as fs from 'fs';
import * as path from 'path';
import { Keypair } from '@solana/web3.js';

// Generates the dedicated DEVNET-ONLY agent keypair for this project.
// The secret is written to .keys/agent-devnet.json (gitignored) and never printed.
const dir = path.join(__dirname, '..', '.keys');
const file = path.join(dir, 'agent-devnet.json');

if (fs.existsSync(file)) {
	const existing = Keypair.fromSecretKey(
		Uint8Array.from(JSON.parse(fs.readFileSync(file, 'utf8')))
	);
	console.log('Keypair already exists. Public key:', existing.publicKey.toBase58());
	process.exit(0);
}

fs.mkdirSync(dir, { recursive: true });
const kp = Keypair.generate();
fs.writeFileSync(file, JSON.stringify(Array.from(kp.secretKey)));
fs.chmodSync(file, 0o600);
console.log('Generated new devnet agent keypair.');
console.log('Public key:', kp.publicKey.toBase58());
console.log('Stored at .keys/agent-devnet.json with mode 600 (secret never printed).');
