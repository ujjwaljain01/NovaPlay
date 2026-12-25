import type { ResolvedTheme, Theme } from '@/types/theme.types';

export const THEME_WIPE_DURATION_MS = 640;
export const THEME_WIPE_REDUCED_DURATION_MS = 180;
export const THEME_WIPE_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';
export const LIQUID_WAVE_VERTEX_COUNT = 40;
export const LIQUID_WAVE_KEYFRAME_COUNT = 12;

export interface WipeOrigin {
	x: number;
	y: number;
	startRadius: number;
}

export interface RectLike {
	left: number;
	top: number;
	width: number;
	height: number;
}

export function resolveTargetTheme(
	nextTheme: Theme,
	prefersDark: boolean,
): ResolvedTheme {
	if (nextTheme === 'system') {
		return prefersDark ? 'dark' : 'light';
	}
	return nextTheme;
}

/**
 * Computes the wipe origin at the exact center of the triggering control,
 * falling back to the top-right corner when no source rect is provided.
 */
export function computeWipeOrigin(
	rect: RectLike | null | undefined,
	viewportWidth: number,
	viewportHeight: number,
): WipeOrigin {
	if (rect && rect.width > 0 && rect.height > 0) {
		return {
			x: Math.round(rect.left + rect.width / 2),
			y: Math.round(rect.top + rect.height / 2),
			startRadius: Math.max(10, Math.min(rect.width, rect.height) * 0.44),
		};
	}

	return {
		x: Math.round(Math.max(0, viewportWidth - 48)),
		y: Math.round(Math.min(48, viewportHeight / 2)),
		startRadius: 12,
	};
}

/**
 * Returns the distance from the origin to the farthest viewport corner, padded
 * slightly so organic wave troughs still clear the entire viewport at t = 1.
 */
export function computeMaxWipeRadius(
	originX: number,
	originY: number,
	viewportWidth: number,
	viewportHeight: number,
	overscan = 1.12,
): number {
	const dx = Math.max(Math.abs(originX), Math.abs(viewportWidth - originX));
	const dy = Math.max(Math.abs(originY), Math.abs(viewportHeight - originY));
	return Math.ceil(Math.hypot(dx, dy) * overscan);
}

/**
 * Generates a single polar polygon clip-path string representing an expanding
 * liquid droplet front with subtle multi-harmonic meniscus undulation.
 */
export function buildLiquidWavePolygon({
	originX,
	originY,
	radius,
	progress,
	phase = 0,
	vertexCount = LIQUID_WAVE_VERTEX_COUNT,
}: {
	originX: number;
	originY: number;
	radius: number;
	progress: number;
	phase?: number;
	vertexCount?: number;
}): string {
	const clampedProgress = Math.max(0, Math.min(1, progress));
	const envelope = Math.sin(Math.PI * clampedProgress);
	const points: string[] = [];

	for (let i = 0; i < vertexCount; i += 1) {
		const theta = (Math.PI * 2 * i) / vertexCount;
		const wave =
			0.055 * Math.sin(3 * theta + phase + 2.4 * clampedProgress) +
			0.032 * Math.sin(5 * theta - 1.1 * phase - 3.2 * clampedProgress) +
			0.018 * Math.cos(2 * theta + 1.8 * clampedProgress);
		const localRadius = Math.max(0, radius * (1 + envelope * wave));
		const px = (originX + localRadius * Math.cos(theta)).toFixed(1);
		const py = (originY + localRadius * Math.sin(theta)).toFixed(1);
		points.push(`${px}px ${py}px`);
	}

	return `polygon(${points.join(', ')})`;
}

/**
 * Generates evenly spaced WAAPI keyframes carrying a fluid undulating clip-path
 * from `startRadius` out to `maxRadius`.
 */
export function buildLiquidWaveKeyframes({
	originX,
	originY,
	startRadius,
	maxRadius,
	phase = 0,
	steps = LIQUID_WAVE_KEYFRAME_COUNT,
	vertexCount = LIQUID_WAVE_VERTEX_COUNT,
}: {
	originX: number;
	originY: number;
	startRadius: number;
	maxRadius: number;
	phase?: number;
	steps?: number;
	vertexCount?: number;
}): Keyframe[] {
	const totalSteps = Math.max(2, steps);
	const keyframes: Keyframe[] = [];

	for (let i = 0; i < totalSteps; i += 1) {
		const t = i / (totalSteps - 1);
		const radius = startRadius + (maxRadius - startRadius) * t;
		keyframes.push({
			offset: t,
			clipPath: buildLiquidWavePolygon({
				originX,
				originY,
				radius,
				progress: t,
				phase,
				vertexCount,
			}),
		});
	}

	return keyframes;
}
