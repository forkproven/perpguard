import * as fs from 'fs';
import type { FenceDecision, GuardEvaluation, OrderIntent } from './fences';

// Append-only guard log (JSONL). Every fence decision and every guard
// evaluation is recorded with a timestamp. This log is the public audit
// trail the submission links to: an order the agent refused appears here
// with the fence it broke and the numbers on both sides.

export interface GuardLogEntry {
	ts: string; // ISO 8601 UTC
	kind: 'order-decision' | 'guard-evaluation';
	order?: OrderIntent;
	decision?: FenceDecision;
	evaluation?: GuardEvaluation;
	/** On-chain transaction signature, when the entry records an executed action. */
	txSignature?: string;
}

export function appendGuardLog(path: string, entry: GuardLogEntry): void {
	fs.appendFileSync(path, JSON.stringify(entry) + '\n', 'utf8');
}

export function readGuardLog(path: string): GuardLogEntry[] {
	if (!fs.existsSync(path)) return [];
	return fs
		.readFileSync(path, 'utf8')
		.split('\n')
		.filter((l) => l.trim().length > 0)
		.map((l) => JSON.parse(l) as GuardLogEntry);
}
