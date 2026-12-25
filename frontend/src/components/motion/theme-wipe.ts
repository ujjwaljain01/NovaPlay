import { flushSync } from 'react-dom';
import type { ResolvedTheme, Theme } from '@/types/theme.types';
import {
	buildLiquidWaveKeyframes,
	computeMaxWipeRadius,
	computeWipeOrigin,
	resolveTargetTheme,
	THEME_WIPE_DURATION_MS,
	THEME_WIPE_EASING,
	THEME_WIPE_REDUCED_DURATION_MS,
} from './theme-wipe.utils';

const TRANSITIONING_ATTR = 'data-theme-transitioning';
const SOURCE_PULSE_ATTR = 'data-theme-wipe-source';
const SOURCE_PULSE_CLEANUP_MS = 620;

interface ViewTransitionLike {
	ready: Promise<void>;
	finished: Promise<void>;
	skipTransition?: () => void;
}

type DocumentWithViewTransition = Document & {
	startViewTransition?: (callback: () => void) => ViewTransitionLike;
};

let activeTransition: ViewTransitionLike | null = null;
let activeAnimation: Animation | null = null;
let pulseCounter = 0;
let wavePhaseCounter = 0;
const sourceCleanupTimers = new WeakMap<HTMLElement, number>();

function getPrefersDark(): boolean {
	if (typeof window === 'undefined' || !window.matchMedia) return false;
	return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function getPrefersReducedMotion(): boolean {
	if (typeof window === 'undefined' || !window.matchMedia) return false;
	return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getCurrentResolvedTheme(): ResolvedTheme | null {
	if (typeof document === 'undefined') return null;
	const attr = document.documentElement.getAttribute('data-theme');
	if (attr === 'light' || attr === 'dark' || attr === 'night') {
		return attr;
	}
	return null;
}

function applyResolvedThemeToDom(resolved: ResolvedTheme) {
	if (typeof document === 'undefined') return;
	const root = document.documentElement;
	root.classList.remove('light', 'dark', 'night');
	root.classList.add(resolved);
	root.setAttribute('data-theme', resolved);
}

function triggerSourceGrowthPulse(sourceElement: HTMLElement | null | undefined) {
	if (!sourceElement || typeof window === 'undefined') return;
	if (getPrefersReducedMotion()) return;

	const existingTimer = sourceCleanupTimers.get(sourceElement);
	if (existingTimer !== undefined) {
		window.clearTimeout(existingTimer);
	}

	pulseCounter = (pulseCounter + 1) % 2;
	const pulseVariant = pulseCounter === 0 ? 'a' : 'b';
	sourceElement.setAttribute(SOURCE_PULSE_ATTR, pulseVariant);

	const timer = window.setTimeout(() => {
		sourceElement.removeAttribute(SOURCE_PULSE_ATTR);
		sourceCleanupTimers.delete(sourceElement);
	}, SOURCE_PULSE_CLEANUP_MS);
	sourceCleanupTimers.set(sourceElement, timer);
}

function cancelInFlightTransition() {
	if (activeAnimation) {
		try {
			activeAnimation.cancel();
		} catch {
			// Ignore already-finished animations
		}
		activeAnimation = null;
	}
	if (activeTransition) {
		try {
			activeTransition.skipTransition?.();
		} catch {
			// Ignore already-skipped transitions
		}
		activeTransition = null;
	}
	if (typeof document !== 'undefined') {
		document.documentElement.removeAttribute(TRANSITIONING_ATTR);
	}
}

export interface RunThemeLiquidWipeOptions {
	nextTheme: Theme;
	sourceElement?: HTMLElement | null;
	applyTheme: (nextTheme: Theme) => void;
}

/**
 * Transitions the document between Light, Dark, and Night palettes with a
 * fluid undulating clip-path wipe growing outward from the triggering control.
 * Respects `prefers-reduced-motion` with a calm opacity cross-dissolve and
 * gracefully falls back when View Transitions are unavailable.
 */
export function runThemeLiquidWipe({
	nextTheme,
	sourceElement,
	applyTheme,
}: RunThemeLiquidWipeOptions): void {
	if (typeof window === 'undefined' || typeof document === 'undefined') {
		applyTheme(nextTheme);
		return;
	}

	const nextResolved = resolveTargetTheme(nextTheme, getPrefersDark());
	const currentResolved = getCurrentResolvedTheme();

	// Still persist preference (e.g. light -> system while OS is light) without a redundant wipe
	if (currentResolved === nextResolved) {
		applyTheme(nextTheme);
		triggerSourceGrowthPulse(sourceElement);
		return;
	}

	cancelInFlightTransition();
	triggerSourceGrowthPulse(sourceElement);

	const doc = document as DocumentWithViewTransition;
	if (typeof doc.startViewTransition !== 'function') {
		applyResolvedThemeToDom(nextResolved);
		applyTheme(nextTheme);
		return;
	}

	const reduceMotion = getPrefersReducedMotion();
	const vw = window.innerWidth;
	const vh = window.innerHeight;
	const sourceRect = sourceElement?.getBoundingClientRect() ?? null;
	const origin = computeWipeOrigin(sourceRect, vw, vh);
	const maxRadius = computeMaxWipeRadius(origin.x, origin.y, vw, vh);
	const phase = (wavePhaseCounter++ * 1.15) % (Math.PI * 2);

	const root = document.documentElement;
	root.setAttribute(TRANSITIONING_ATTR, 'true');

	const commitDomTheme = () => {
		applyResolvedThemeToDom(nextResolved);
		flushSync(() => {
			applyTheme(nextTheme);
		});
	};

	const transition = doc.startViewTransition(commitDomTheme);
	activeTransition = transition;

	transition.ready
		.then(() => {
			if (activeTransition !== transition) return;

			if (reduceMotion) {
				activeAnimation = root.animate(
					{ opacity: [0, 1] },
					{
						duration: THEME_WIPE_REDUCED_DURATION_MS,
						easing: 'ease-out',
						pseudoElement: '::view-transition-new(root)',
						fill: 'both',
					},
				);
				return;
			}

			const keyframes = buildLiquidWaveKeyframes({
				originX: origin.x,
				originY: origin.y,
				startRadius: origin.startRadius,
				maxRadius,
				phase,
			});

			activeAnimation = root.animate(keyframes, {
				duration: THEME_WIPE_DURATION_MS,
				easing: THEME_WIPE_EASING,
				pseudoElement: '::view-transition-new(root)',
				fill: 'both',
			});
		})
		.catch(() => {
			if (activeTransition === transition) {
				root.removeAttribute(TRANSITIONING_ATTR);
				activeTransition = null;
				activeAnimation = null;
			}
		});

	transition.finished
		.finally(() => {
			if (activeTransition === transition) {
				root.removeAttribute(TRANSITIONING_ATTR);
				activeTransition = null;
				activeAnimation = null;
			}
		})
		.catch(() => {});
}
