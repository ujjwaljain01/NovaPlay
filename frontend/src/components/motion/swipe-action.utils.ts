export const SWIPE_LOCK_DISTANCE_PX = 8;
export const SWIPE_AXIS_RATIO = 1.25;
export const SWIPE_OPEN_RATIO = 0.42;
export const SWIPE_OPEN_VELOCITY_PX = 0.35;
export const SWIPE_ACTION_WIDTH_PX = 76;
export const SWIPE_PEEK_DELAY_MS = 450;
export const SWIPE_PEEK_HOLD_MS = 160;
export const SWIPE_PEEK_MAX_PX = 56;
export const SWIPE_PEEK_RATIO = 0.62;
export const SWIPE_PEEK_VIEWPORT_THRESHOLD = 0.25;
export const SWIPE_PEEK_ROOT_MARGIN = '0px 0px -32px 0px';

export interface SwipePeekViewportInput {
	isIntersecting: boolean;
	intersectionRatio: number;
	intersectionHeight?: number;
	rootHeight?: number;
	boundingHeight?: number;
}

export interface SwipeOffsetInput {
	deltaX: number;
	startOffset: number;
	trayWidth: number;
}

export interface SwipeSnapInput {
	offset: number;
	velocityX: number;
	trayWidth: number;
}

function rubberBand(excess: number, limit: number): number {
	const safeLimit = Math.max(1, limit);
	return (safeLimit * excess) / (safeLimit + Math.abs(excess) * 1.8);
}

/**
 * Computes the clamped horizontal offset (<= 0 for left-swipe reveal) with
 * subtle asymptotic resistance past both edges.
 */
export function computeSwipeOffset({
	deltaX,
	startOffset,
	trayWidth,
}: SwipeOffsetInput): number {
	const safeWidth = Math.max(0, trayWidth);
	if (safeWidth === 0 || !Number.isFinite(deltaX)) {
		return 0;
	}

	const raw = startOffset + deltaX;
	if (raw > 0) {
		return rubberBand(raw, 28) * 0.45;
	}
	if (raw < -safeWidth) {
		return -safeWidth - rubberBand(-(raw + safeWidth), 40);
	}
	return raw;
}

/**
 * Locks gesture direction to horizontal swipe only when horizontal movement
 * clearly beats vertical scrolling movement.
 */
export function isHorizontalSwipeLock(deltaX: number, deltaY: number): boolean {
	const absX = Math.abs(deltaX);
	const absY = Math.abs(deltaY);
	return absX >= SWIPE_LOCK_DISTANCE_PX && absX > absY * SWIPE_AXIS_RATIO;
}

/**
 * Determines whether releasing a swipe should snap the action tray open or closed.
 */
export function shouldOpenSwipeTray({
	offset,
	velocityX,
	trayWidth,
}: SwipeSnapInput): boolean {
	const safeWidth = Math.max(0, trayWidth);
	if (safeWidth === 0) return false;

	if (velocityX <= -SWIPE_OPEN_VELOCITY_PX) {
		return true;
	}
	if (velocityX >= SWIPE_OPEN_VELOCITY_PX) {
		return false;
	}
	return -offset >= safeWidth * SWIPE_OPEN_RATIO;
}

/**
 * Normalizes tray reveal progress to [0, 1] for subtle action icon entrance.
 */
export function computeActionProgress(
	offset: number,
	trayWidth: number,
): number {
	const safeWidth = Math.max(0, trayWidth);
	if (safeWidth === 0) return 0;
	return Math.min(1, Math.max(0, -offset / safeWidth));
}

/**
 * Computes a restrained first-load rubber-band peek distance (positive px)
 * to reveal a sliver of the swipe action tray without feeling left open.
 */
export function computeSwipePeekDistance(trayWidth: number): number {
	const safeWidth = Math.max(0, trayWidth);
	if (safeWidth === 0) return 0;
	return Math.min(SWIPE_PEEK_MAX_PX, Math.round(safeWidth * SWIPE_PEEK_RATIO));
}

/**
 * Determines whether a swipe row is meaningfully visible inside the viewport
 * before firing its one-time rubber-band peek hint. Handles very tall rows
 * that cannot satisfy the 25% ratio threshold on short viewports.
 */
export function isSwipePeekRowVisible({
	isIntersecting,
	intersectionRatio,
	intersectionHeight,
	rootHeight,
	boundingHeight,
}: SwipePeekViewportInput): boolean {
	if (!isIntersecting) return false;
	if (intersectionRatio >= SWIPE_PEEK_VIEWPORT_THRESHOLD) return true;
	if (
		rootHeight !== undefined &&
		rootHeight > 0 &&
		intersectionHeight !== undefined &&
		boundingHeight !== undefined
	) {
		return intersectionHeight >= Math.min(rootHeight * 0.45, boundingHeight);
	}
	return false;
}
