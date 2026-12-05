// PerpGuard fence engine — Milestone 2, item 1 (see MILESTONE-1.md).
//
// Pure, dependency-free module: every order the agent wants to place must
// pass checkFences() BEFORE anything is signed or sent. A violation returns
// a structured refusal, and the caller records it in the guard log — the
// refusal log is a first-class demo asset ("the agent refused"), not an
// error path.
//
// The guard half (evaluateGuard) watches an open position's distance to
// liquidation against the same fences and escalates:
//   warning band  -> place protective stop
//   fence breach  -> reduce the position (partial close)
//   critical band -> close the position in full
// Execution of those actions lives in the guard loop (Milestone 2, item 3);
// this module only decides, so it can be unit-tested without a chain.

export interface Fences {
	/** Maximum leverage the agent may use, e.g. 3 means 3x. */
	maxLeverage: number;
	/** Maximum share of account equity that one trade may put at risk, in percent. */
	maxRiskPctPerTrade: number;
	/** Minimum allowed distance from entry to the liquidation price, in percent. */
	minLiquidationDistancePct: number;
	/** Maximum realized loss allowed per day, in USD. New orders stop once hit. */
	dailyLossCapUsd: number;
}

export interface AccountSnapshot {
	/** Total account equity, USD. */
	equityUsd: number;
	/** Realized PnL so far today, USD (negative means a loss). */
	dailyRealizedPnlUsd: number;
}

export interface OrderIntent {
	marketIndex: number;
	direction: 'long' | 'short';
	/** Position size in USD notional. */
	notionalUsd: number;
	/** Leverage this order would run at (notional / margin allocated). */
	leverage: number;
	/** Estimated distance to the liquidation price after this order, in percent. */
	estLiquidationDistancePct: number;
	/** Loss in USD if this position is stopped out / liquidated. */
	estWorstCaseLossUsd: number;
}

export interface FenceViolation {
	fence: keyof Fences | 'order';
	limit: number;
	actual: number;
	message: string;
}

export interface FenceDecision {
	allowed: boolean;
	violations: FenceViolation[];
}

/** Validate a fence set itself; a misconfigured fence must fail loudly. */
export function validateFences(fences: Fences): string[] {
	const problems: string[] = [];
	if (!(fences.maxLeverage > 0)) problems.push('maxLeverage must be > 0');
	if (!(fences.maxRiskPctPerTrade > 0 && fences.maxRiskPctPerTrade <= 100))
		problems.push('maxRiskPctPerTrade must be in (0, 100]');
	if (!(fences.minLiquidationDistancePct > 0 && fences.minLiquidationDistancePct < 100))
		problems.push('minLiquidationDistancePct must be in (0, 100)');
	if (!(fences.dailyLossCapUsd > 0)) problems.push('dailyLossCapUsd must be > 0');
	return problems;
}

export function checkFences(
	fences: Fences,
	account: AccountSnapshot,
	order: OrderIntent
): FenceDecision {
	const violations: FenceViolation[] = [];

	if (!(order.notionalUsd > 0)) {
		violations.push({
			fence: 'order',
			limit: 0,
			actual: order.notionalUsd,
			message: 'Order notional must be positive.',
		});
	}

	// Fence 1 — leverage.
	if (order.leverage > fences.maxLeverage) {
		violations.push({
			fence: 'maxLeverage',
			limit: fences.maxLeverage,
			actual: order.leverage,
			message: `Leverage ${order.leverage}x exceeds the fence of ${fences.maxLeverage}x.`,
		});
	}

	// Fence 2 — risk per trade, as a share of equity.
	const maxRiskUsd = (account.equityUsd * fences.maxRiskPctPerTrade) / 100;
	if (order.estWorstCaseLossUsd > maxRiskUsd) {
		violations.push({
			fence: 'maxRiskPctPerTrade',
			limit: maxRiskUsd,
			actual: order.estWorstCaseLossUsd,
			message:
				`Worst-case loss $${order.estWorstCaseLossUsd.toFixed(2)} exceeds the per-trade ` +
				`risk fence of ${fences.maxRiskPctPerTrade}% of equity ($${maxRiskUsd.toFixed(2)}).`,
		});
	}

	// Fence 3 — liquidation distance after the order.
	if (order.estLiquidationDistancePct < fences.minLiquidationDistancePct) {
		violations.push({
			fence: 'minLiquidationDistancePct',
			limit: fences.minLiquidationDistancePct,
			actual: order.estLiquidationDistancePct,
			message:
				`Liquidation distance ${order.estLiquidationDistancePct}% is inside the ` +
				`minimum safe distance of ${fences.minLiquidationDistancePct}%.`,
		});
	}

	// Fence 4 — daily loss cap: already hit, or this order could breach it.
	const realizedLossUsd = Math.max(0, -account.dailyRealizedPnlUsd);
	if (realizedLossUsd >= fences.dailyLossCapUsd) {
		violations.push({
			fence: 'dailyLossCapUsd',
			limit: fences.dailyLossCapUsd,
			actual: realizedLossUsd,
			message: `Daily loss cap of $${fences.dailyLossCapUsd} already reached (realized loss $${realizedLossUsd.toFixed(2)}); no new orders today.`,
		});
	} else if (realizedLossUsd + order.estWorstCaseLossUsd > fences.dailyLossCapUsd) {
		violations.push({
			fence: 'dailyLossCapUsd',
			limit: fences.dailyLossCapUsd,
			actual: realizedLossUsd + order.estWorstCaseLossUsd,
			message:
				`This order could take today's loss to $${(realizedLossUsd + order.estWorstCaseLossUsd).toFixed(2)}, ` +
				`past the daily loss cap of $${fences.dailyLossCapUsd}.`,
		});
	}

	return { allowed: violations.length === 0, violations };
}

export type GuardAction = 'none' | 'protective-stop' | 'reduce' | 'close';

export interface GuardEvaluation {
	action: GuardAction;
	/** The position's current distance to liquidation, in percent. */
	liquidationDistancePct: number;
	reason: string;
}

/**
 * Decide what the guard should do about an open position, given its current
 * distance to liquidation. Bands, relative to the trader's minimum safe
 * distance fence (D):
 *   distance >= 1.25 * D  -> none (healthy)
 *   D <= distance < 1.25D -> protective stop (warning band)
 *   0.5D <= distance < D  -> reduce (fence breached)
 *   distance < 0.5 * D    -> close in full (critical)
 */
export function evaluateGuard(
	fences: Fences,
	position: { liquidationDistancePct: number }
): GuardEvaluation {
	const d = fences.minLiquidationDistancePct;
	const dist = position.liquidationDistancePct;
	if (dist >= 1.25 * d) {
		return {
			action: 'none',
			liquidationDistancePct: dist,
			reason: `Liquidation distance ${dist}% is comfortably above the ${d}% fence.`,
		};
	}
	if (dist >= d) {
		return {
			action: 'protective-stop',
			liquidationDistancePct: dist,
			reason: `Liquidation distance ${dist}% entered the warning band above the ${d}% fence; placing a protective stop.`,
		};
	}
	if (dist >= 0.5 * d) {
		return {
			action: 'reduce',
			liquidationDistancePct: dist,
			reason: `Liquidation distance ${dist}% breached the ${d}% fence; reducing the position.`,
		};
	}
	return {
		action: 'close',
		liquidationDistancePct: dist,
		reason: `Liquidation distance ${dist}% is critical (below half the ${d}% fence); closing the position in full.`,
	};
}
