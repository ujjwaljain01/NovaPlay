export const PLAYER_HOLD_DELAY_MS = 300;
export const PLAYER_HOLD_SPEED_RATE = 2;
export const PLAYER_TAP_DISAMBIGUATION_MS = 220;
export const PLAYER_SEEK_ACCUMULATION_WINDOW_MS = 650;
export const PLAYER_SEEK_STEP_SECONDS = 10;
export const PLAYER_MOVE_TOLERANCE_PX = 10;
export const LEFT_ZONE_MAX_RATIO = 0.3;
export const RIGHT_ZONE_MIN_RATIO = 0.7;

export type PlayerGestureZone = 'left' | 'center' | 'right';
export type PlayerSeekDirection = 'backward' | 'forward';

export interface SeekAccumulationState {
	zone: 'left' | 'right' | null;
	seconds: number;
	lastSeekAt: number;
}

export interface SeekAccumulationResult extends SeekAccumulationState {
	deltaSeconds: number;
	direction: PlayerSeekDirection;
}

const INTERACTIVE_PLAYER_TARGET_SELECTOR = [
	'button',
	'a',
	'input',
	'select',
	'textarea',
	'[role="button"]',
	'[role="slider"]',
	'[role="menuitem"]',
	'[role="menu"]',
	'.vds-slider',
	'.vds-menu',
	'.vds-controls-group button',
	'[data-no-player-gestures]',
].join(', ');

export function classifyGestureZone(
	clientX: number,
	rectLeft: number,
	rectWidth: number,
): PlayerGestureZone {
	if (!Number.isFinite(clientX) || !Number.isFinite(rectLeft) || !Number.isFinite(rectWidth) || rectWidth <= 0) {
		return 'center';
	}

	const ratio = (clientX - rectLeft) / rectWidth;
	if (ratio < LEFT_ZONE_MAX_RATIO) return 'left';
	if (ratio > RIGHT_ZONE_MIN_RATIO) return 'right';
	return 'center';
}

export function computeClampedSeekTime(
	currentTime: number,
	deltaSeconds: number,
	duration: number,
): number {
	const safeCurrent = Number.isFinite(currentTime) && currentTime >= 0 ? currentTime : 0;
	const rawNext = Math.max(0, safeCurrent + deltaSeconds);
	if (Number.isFinite(duration) && duration > 0) {
		return Math.min(duration, rawNext);
	}
	return rawNext;
}

export function exceedsMoveTolerance(
	startX: number,
	startY: number,
	currentX: number,
	currentY: number,
	tolerancePx: number = PLAYER_MOVE_TOLERANCE_PX,
): boolean {
	return Math.hypot(currentX - startX, currentY - startY) > tolerancePx;
}

export function isInteractivePlayerTarget(target: unknown): boolean {
	if (!target || typeof target !== 'object') return false;
	const maybeElement = target as { closest?: (selector: string) => unknown };
	if (typeof maybeElement.closest !== 'function') return false;
	return Boolean(maybeElement.closest(INTERACTIVE_PLAYER_TARGET_SELECTOR));
}

export function shouldPreventGestureContextMenu({
	isInteractiveTarget,
	pointerType,
	holdActivated,
	recentlyHeld,
}: {
	isInteractiveTarget: boolean;
	pointerType: string;
	holdActivated: boolean;
	recentlyHeld: boolean;
}): boolean {
	if (isInteractiveTarget) return false;
	return holdActivated || recentlyHeld || pointerType !== 'mouse';
}

export function advanceSeekAccumulation(
	previous: SeekAccumulationState,
	zone: 'left' | 'right',
	nowMs: number,
	windowMs: number = PLAYER_SEEK_ACCUMULATION_WINDOW_MS,
): SeekAccumulationResult {
	const isWithinWindow =
		previous.zone === zone && nowMs - previous.lastSeekAt <= windowMs;
	const seconds = isWithinWindow
		? previous.seconds + PLAYER_SEEK_STEP_SECONDS
		: PLAYER_SEEK_STEP_SECONDS;
	const direction: PlayerSeekDirection = zone === 'left' ? 'backward' : 'forward';
	const deltaSeconds =
		zone === 'left' ? -PLAYER_SEEK_STEP_SECONDS : PLAYER_SEEK_STEP_SECONDS;

	return {
		zone,
		seconds,
		lastSeekAt: nowMs,
		deltaSeconds,
		direction,
	};
}
