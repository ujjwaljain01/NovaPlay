export const RUBBER_BAND_MAX_PX = 84;
export const RUBBER_BAND_RESISTANCE = 2.4;

/**
 * Asymptotic rubber-band damping curve matching native overscroll feel.
 * Smoothly approaches +/-max as rawDistance grows without hard clamping.
 */
export function applyRubberBandDamping(
	rawDistance: number,
	maxPx: number = RUBBER_BAND_MAX_PX,
	resistance: number = RUBBER_BAND_RESISTANCE,
): number {
	if (!Number.isFinite(rawDistance) || rawDistance === 0 || maxPx <= 0) {
		return 0;
	}
	const sign = rawDistance > 0 ? 1 : -1;
	const abs = Math.abs(rawDistance);
	return sign * maxPx * (1 - 1 / (abs / (maxPx * resistance) + 1));
}

export interface ScrollEdgeMetrics {
	scrollY: number;
	viewportHeight: number;
	scrollHeight: number;
}

export function isAtTopEdge(metrics: ScrollEdgeMetrics, epsilon = 1.5): boolean {
	return metrics.scrollY <= epsilon;
}

export function isAtBottomEdge(metrics: ScrollEdgeMetrics, epsilon = 2): boolean {
	return metrics.scrollY + metrics.viewportHeight >= metrics.scrollHeight - epsilon;
}

/**
 * Determines whether a vertical scroll delta should contribute to rubber-band
 * overscroll, or unwind an active pull, given current viewport scroll edges.
 *
 * Convention:
 * - Positive `pullDelta` pulls the content DOWN (overscroll past top edge).
 * - Negative `pullDelta` pulls the content UP (overscroll past bottom edge).
 */
export function nextRubberBandRawOffset({
	currentRaw,
	pullDelta,
	metrics,
	maxRaw = 480,
}: {
	currentRaw: number;
	pullDelta: number;
	metrics: ScrollEdgeMetrics;
	maxRaw?: number;
}): number {
	if (!Number.isFinite(pullDelta) || pullDelta === 0) {
		return currentRaw;
	}

	const clampRaw = (value: number) => Math.max(-maxRaw, Math.min(maxRaw, value));

	// Pulling content down (user scrolled/dragged up past top edge)
	if (pullDelta > 0) {
		if (currentRaw < 0) {
			// Unwind bottom overscroll first without jumping past zero into top pull
			return Math.min(0, currentRaw + pullDelta);
		}
		if (isAtTopEdge(metrics)) {
			return clampRaw(currentRaw + pullDelta);
		}
		return 0;
	}

	// Pulling content up (user scrolled/dragged down past bottom edge)
	if (currentRaw > 0) {
		// Unwind top overscroll first without jumping past zero into bottom pull
		return Math.max(0, currentRaw + pullDelta);
	}
	if (isAtBottomEdge(metrics)) {
		return clampRaw(currentRaw + pullDelta);
	}
	return 0;
}
