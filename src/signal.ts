// PerpGuard signal engine — Milestone 2, item 2 (see MILESTONE-1.md).
//
// Port of the make.fun race logic into the interface the fence engine
// consumes (OrderIntent from src/fences.ts). The logic is taken from the
// two causal race engines that produced the dev-measured track record
// (+$148.78 BTC 4h race, +$87.29 stocks 24h race):
//
//   - Trailing-return momentum test (stocks race engine): every decision
//     reads the return over a lookback window — closes[now] vs
//     closes[now - lookback] — never a single tick.
//   - Tranched entry (stocks race engine): the target position is built
//     in equal tranches spaced a few ticks apart, each tranche sized from
//     the CURRENT shortfall to target, so a refused or unfilled tranche
//     makes the next one larger instead of desynchronising the schedule.
//   - Catastrophe exit (stocks race engine): once the entry is done, a
//     periodic check exits the position when the direction-adjusted
//     trailing return falls under the exit threshold (-4% in the race);
//     exactly ONE re-entry is allowed, when the trailing return recovers
//     above the re-entry threshold (-1% in the race).
//   - Disaster stop (BTC race engine): independent of the check cadence,
//     an adverse move of 8% from the average entry fill closes the
//     position on the next tick.
//
// Perp adaptations, kept minimal: the race engines were long-only spot;
// PerpGuard trades perps, so the entry direction follows the sign of the
// momentum (non-negative trailing return -> long, negative -> short) and
// every threshold test is direction-adjusted. The race constants were
// tuned for 1-minute bars (lookback 240, checks every 60); here they are
// configuration, with defaults scaled to the demo's tick length — the
// ratios and the state machine are the race engine's, unchanged.
//
// Pure and deterministic: no clock, no randomness, no I/O. The engine is
// a function of the price sequence and the fill/rejection outcomes the
// caller reports back, so the same tape always produces the same intents.

import type { AccountSnapshot, OrderIntent } from './fences';

export interface SignalConfig {
	/** Perp market index the intents target (SOL-PERP = 0 on Drift devnet). */
	marketIndex: number;
	/** Leverage every open intent runs at; the fences judge it. */
	leverage: number;
	/** Target position notional as a fraction of account equity, e.g. 0.3. */
	targetEquityFraction: number;
	/** Trailing-return lookback, in ticks (race engine: 240 one-minute bars). */
	lookbackBars: number;
	/** Entry tranches (race engine: 6). */
	tranches: number;
	/** Ticks between entry tranches (race engine: 4). */
	trancheEveryTicks: number;
	/** Ticks between catastrophe checks once holding (race engine: 60). */
	checkEveryTicks: number;
	/** Exit when direction-adjusted trailing return falls under this, in percent (race: -4). */
	exitTrailingPct: number;
	/** Re-enter (once) when it recovers above this, in percent (race: -1). */
	reenterTrailingPct: number;
	/** Disaster stop: adverse move from average entry, in percent (BTC race: 8). */
	disasterStopPct: number;
	/** Maintenance margin ratio used in the liquidation-distance estimate (Drift SOL-PERP: 0.04). */
	maintenanceMarginRatio: number;
}

export const DEFAULT_SIGNAL_CONFIG: SignalConfig = {
	marketIndex: 0,
	leverage: 3,
	targetEquityFraction: 0.3,
	lookbackBars: 24,
	tranches: 6,
	trancheEveryTicks: 4,
	checkEveryTicks: 12,
	exitTrailingPct: -4,
	reenterTrailingPct: -1,
	disasterStopPct: 8,
	maintenanceMarginRatio: 0.04,
};

export interface SignalIntent extends OrderIntent {
	/** 'open' builds or adds to the position; 'close' exits it in full. */
	kind: 'open' | 'close';
	/** Why the engine emitted this intent, in plain words (goes into the guard log). */
	reason: string;
	/** Direction-adjusted trailing return at decision time, in percent (null before warmup). */
	trailingReturnPct: number | null;
}

export interface SignalSnapshot {
	phase: 'warmup' | 'entering' | 'holding' | 'flat';
	direction: 'long' | 'short' | null;
	openNotionalUsd: number;
	avgEntryPrice: number | null;
	tranchesSent: number;
	reentered: boolean;
	ticksSeen: number;
}

/** Trailing return over the lookback window, in percent; null until enough closes exist. */
export function trailingReturnPct(closes: number[], lookbackBars: number): number | null {
	if (closes.length <= lookbackBars) return null;
	const now = closes[closes.length - 1];
	const then = closes[closes.length - 1 - lookbackBars];
	if (!(then > 0)) return null;
	return (now / then - 1) * 100;
}

/**
 * Estimated distance to the liquidation price for a fresh position, in
 * percent: a position at leverage L is wiped out by an adverse move of
 * roughly 1/L, less the maintenance margin that triggers liquidation
 * first. At 3x with a 4% maintenance margin: (1/3 - 0.04) * 100 = 29.33%.
 */
export function estimateLiquidationDistancePct(
	leverage: number,
	maintenanceMarginRatio: number
): number {
	const pct = Math.max(0.5, (1 / leverage - maintenanceMarginRatio) * 100);
	return Math.round(pct * 100) / 100;
}

export class SignalEngine {
	private readonly config: SignalConfig;
	private closes: number[] = [];
	private phase: SignalSnapshot['phase'] = 'warmup';
	private direction: 'long' | 'short' | null = null;
	private openNotionalUsd = 0;
	private avgEntryPrice: number | null = null;
	private targetNotionalUsd = 0;
	private tranchesSent = 0;
	private nextTrancheTick = 0;
	private nextCheckTick = Number.POSITIVE_INFINITY;
	private exitedOnce = false;
	private reentered = false;

	constructor(config: Partial<SignalConfig> = {}) {
		this.config = { ...DEFAULT_SIGNAL_CONFIG, ...config };
	}

	snapshot(): SignalSnapshot {
		return {
			phase: this.phase,
			direction: this.direction,
			openNotionalUsd: this.openNotionalUsd,
			avgEntryPrice: this.avgEntryPrice,
			tranchesSent: this.tranchesSent,
			reentered: this.reentered,
			ticksSeen: this.closes.length,
		};
	}

	/**
	 * Feed one price tick; returns the intent for this tick, or null.
	 * The caller MUST report the outcome via applyFill()/applyRejection()
	 * before the next call when an intent is returned: position state is
	 * only mutated by reported fills, exactly like the race engines folded
	 * the fills the harness reported.
	 */
	nextIntent(price: number, account: AccountSnapshot): SignalIntent | null {
		if (!(price > 0)) throw new Error(`SignalEngine: price must be positive, got ${price}`);
		this.closes.push(price);
		const tick = this.closes.length - 1;
		const trailing = trailingReturnPct(this.closes, this.config.lookbackBars);
		const dirAdj = (v: number) => (this.direction === 'short' ? -v : v);

		if (this.openNotionalUsd > 0 && this.avgEntryPrice !== null && this.direction) {
			// Disaster stop — checked every tick, ahead of everything else.
			const adverse =
				this.direction === 'long'
					? ((this.avgEntryPrice - price) / this.avgEntryPrice) * 100
					: ((price - this.avgEntryPrice) / this.avgEntryPrice) * 100;
			if (adverse >= this.config.disasterStopPct) {
				return this.closeIntent(
					`Disaster stop: price moved ${adverse.toFixed(2)}% against the ` +
						`${this.direction} entry at ${this.avgEntryPrice.toFixed(2)} ` +
						`(stop at ${this.config.disasterStopPct}%).`,
					trailing === null ? null : dirAdj(trailing)
				);
			}
			// Catastrophe check — periodic, holding phase only.
			if (this.phase === 'holding' && tick >= this.nextCheckTick) {
				this.nextCheckTick = tick + this.config.checkEveryTicks;
				if (trailing !== null && dirAdj(trailing) < this.config.exitTrailingPct) {
					return this.closeIntent(
						`Catastrophe exit: trailing return ${dirAdj(trailing).toFixed(2)}% over ` +
							`${this.config.lookbackBars} ticks is under the ${this.config.exitTrailingPct}% ` +
							`threshold for the ${this.direction} position.`,
						dirAdj(trailing)
					);
				}
			}
			// A position that is still being built falls through to the entry
			// logic below; a held position has nothing else to do this tick.
			if (this.phase !== 'entering') return null;
		}

		// Flat. Warmup until the trailing return exists.
		if (trailing === null) return null;

		if (this.phase === 'warmup' || this.phase === 'entering') {
			if (this.phase === 'warmup') {
				// Entry start: momentum sign picks the direction, the account
				// snapshot fixes the target for the whole entry.
				this.direction = trailing >= 0 ? 'long' : 'short';
				this.targetNotionalUsd = account.equityUsd * this.config.targetEquityFraction;
				this.phase = 'entering';
				this.tranchesSent = 0;
				this.nextTrancheTick = tick;
			}
			if (tick < this.nextTrancheTick || this.tranchesSent >= this.config.tranches) return null;
			const remaining = this.config.tranches - this.tranchesSent;
			const shortfall = this.targetNotionalUsd - this.openNotionalUsd;
			this.tranchesSent++;
			this.nextTrancheTick = tick + this.config.trancheEveryTicks;
			if (this.tranchesSent >= this.config.tranches) {
				// Last tranche sent: schedule the first catastrophe check. The
				// phase itself flips to 'holding'/'flat' when the caller
				// reports this tranche's outcome (applyFill/applyRejection).
				this.nextCheckTick = Math.max(
					tick + this.config.checkEveryTicks,
					this.config.lookbackBars
				);
			}
			if (!(shortfall > 0)) return null;
			const notionalUsd = remaining === 1 ? shortfall : shortfall / remaining;
			return this.openIntent(
				notionalUsd,
				`Entry tranche ${this.tranchesSent}/${this.config.tranches}: trailing return ` +
					`${dirAdj(trailing).toFixed(2)}% over ${this.config.lookbackBars} ticks; building the ` +
					`${this.direction} position toward $${this.targetNotionalUsd.toFixed(2)}.`,
				dirAdj(trailing)
			);
		}

		// Flat after an exit: the race engine's single re-entry.
		if (this.phase === 'flat' && this.exitedOnce && !this.reentered && this.direction) {
			if (tick < this.nextCheckTick) return null;
			this.nextCheckTick = tick + this.config.checkEveryTicks;
			if (dirAdj(trailing) > this.config.reenterTrailingPct) {
				this.reentered = true;
				this.phase = 'holding';
				this.nextCheckTick = tick + this.config.checkEveryTicks;
				return this.openIntent(
					this.targetNotionalUsd,
					`Re-entry (the one allowed): trailing return recovered to ` +
						`${dirAdj(trailing).toFixed(2)}%, above the ${this.config.reenterTrailingPct}% ` +
						`re-entry threshold; restoring the ${this.direction} position.`,
					dirAdj(trailing)
				);
			}
		}
		return null;
	}

	/** Report that an emitted intent filled at the current tick's price. */
	applyFill(intent: SignalIntent, fillPrice: number): void {
		if (intent.kind === 'open') {
			const prev = this.openNotionalUsd;
			const total = prev + intent.notionalUsd;
			this.avgEntryPrice =
				prev === 0 || this.avgEntryPrice === null
					? fillPrice
					: (this.avgEntryPrice * prev + fillPrice * intent.notionalUsd) / total;
			this.openNotionalUsd = total;
			if (this.phase === 'entering' && this.tranchesSent >= this.config.tranches) {
				this.phase = 'holding';
			}
			if (this.phase === 'flat') this.phase = 'holding'; // re-entry fill
		} else {
			this.openNotionalUsd = 0;
			this.avgEntryPrice = null;
			this.exitedOnce = true;
			this.phase = 'flat';
		}
	}

	/** Report that an emitted intent was refused (e.g. by the fences) or failed. */
	applyRejection(intent: SignalIntent): void {
		if (intent.kind === 'open' && this.phase === 'entering') {
			// The tranche slot is consumed; the next tranche's shortfall-based
			// sizing grows to cover the miss, as in the race engine. Once the
			// last tranche is refused, the entry is over either way.
			if (this.tranchesSent >= this.config.tranches) {
				this.phase = this.openNotionalUsd > 0 ? 'holding' : 'flat';
			}
		}
		if (intent.kind === 'open' && this.phase === 'holding' && this.openNotionalUsd === 0) {
			// A refused re-entry: the one re-entry was spent when the order
			// was sent (the race engine marks it the same way); go back to
			// flat so the engine idles instead of wedging in 'holding'.
			this.phase = 'flat';
		}
		// A refused close changes nothing: the position is still open and the
		// exit conditions will emit the close again on a later tick.
	}

	private openIntent(notionalUsd: number, reason: string, trailing: number | null): SignalIntent {
		return {
			marketIndex: this.config.marketIndex,
			direction: this.direction ?? 'long',
			notionalUsd,
			leverage: this.config.leverage,
			estLiquidationDistancePct: estimateLiquidationDistancePct(
				this.config.leverage,
				this.config.maintenanceMarginRatio
			),
			// If the disaster stop is what saves this position, the loss is
			// the stop distance applied to the notional — the honest worst
			// case the fences should judge.
			estWorstCaseLossUsd: (notionalUsd * this.config.disasterStopPct) / 100,
			kind: 'open',
			reason,
			trailingReturnPct: trailing,
		};
	}

	private closeIntent(reason: string, trailing: number | null): SignalIntent {
		return {
			marketIndex: this.config.marketIndex,
			// A close is an order in the opposite direction of the position.
			direction: this.direction === 'long' ? 'short' : 'long',
			notionalUsd: this.openNotionalUsd,
			// Closing adds no new leverage or liquidation risk: it removes both.
			leverage: 1,
			estLiquidationDistancePct: 100,
			estWorstCaseLossUsd: 0,
			kind: 'close',
			reason,
			trailingReturnPct: trailing,
		};
	}
}
