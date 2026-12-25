import { useEffect, useRef, type ReactNode } from 'react';
import {
	motion,
	useMotionValue,
	useReducedMotion,
	useSpring,
} from 'motion/react';
import { cn } from '@/lib/utils';
import {
	applyRubberBandDamping,
	isAtBottomEdge,
	isAtTopEdge,
	nextRubberBandRawOffset,
} from './rubber-band.utils';

const SPRING_CONFIG = {
	stiffness: 300,
	damping: 28,
	mass: 0.68,
};

const WHEEL_SETTLE_MS = 45;
const OVERLAY_SELECTOR =
	'[role="dialog"], [data-slot="menu-modal-content"], [data-slot="dialog-content"], [data-slot="sheet-content"], [data-slot="bottom-sheet"]';

function getScrollMetrics() {
	return {
		scrollY: window.scrollY || window.pageYOffset || 0,
		viewportHeight: window.innerHeight || document.documentElement.clientHeight || 0,
		scrollHeight: document.documentElement.scrollHeight || document.body.scrollHeight || 0,
	};
}

function shouldIgnoreEventTarget(
	target: EventTarget | null,
	deltaY: number,
): boolean {
	if (!(target instanceof HTMLElement)) return false;

	if (target.closest(OVERLAY_SELECTOR)) {
		return true;
	}

	const tag = target.tagName;
	if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
		return true;
	}

	// Respect nested vertically scrollable containers that still have room to scroll
	let node: HTMLElement | null = target;
	while (node && node !== document.body && node !== document.documentElement) {
		const style = window.getComputedStyle(node);
		const overflowY = style.overflowY;
		if (overflowY === 'auto' || overflowY === 'scroll') {
			const canScrollDown = node.scrollTop + node.clientHeight < node.scrollHeight - 1;
			const canScrollUp = node.scrollTop > 1;
			if ((deltaY > 0 && canScrollDown) || (deltaY < 0 && canScrollUp)) {
				return true;
			}
		}
		node = node.parentElement;
	}

	return false;
}

export interface RubberBandGridContainerProps {
	children: ReactNode;
	className?: string;
	maxOverscrollPx?: number;
}

/**
 * Adds elastic iOS/macOS-style rubber-band overscroll past the top and bottom
 * viewport edges with a spring-back return for card-grid pages.
 */
export function RubberBandGridContainer({
	children,
	className,
	maxOverscrollPx = 84,
}: RubberBandGridContainerProps) {
	const shouldReduceMotion = useReducedMotion();
	const rawY = useMotionValue(0);
	const springY = useSpring(rawY, SPRING_CONFIG);
	const containerRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (shouldReduceMotion || typeof window === 'undefined') {
			rawY.set(0);
			return;
		}

		let accumulatedRaw = 0;
		let wheelSettleTimer: number | null = null;
		let lastTouchY: number | null = null;
		let lastTouchX: number | null = null;
		let isTouchPulling = false;
		let isAnimatingTransform = false;

		const setWillChange = (active: boolean) => {
			if (isAnimatingTransform === active) return;
			isAnimatingTransform = active;
			const el = containerRef.current;
			if (el) {
				el.style.willChange = active ? 'transform' : '';
			}
		};

		const clearWheelTimer = () => {
			if (wheelSettleTimer !== null) {
				window.clearTimeout(wheelSettleTimer);
				wheelSettleTimer = null;
			}
		};

		const springBack = () => {
			clearWheelTimer();
			accumulatedRaw = 0;
			isTouchPulling = false;
			rawY.set(0);
		};

		const unsubscribeSpring = springY.on('change', (latest) => {
			setWillChange(Math.abs(latest) > 0.1 || Math.abs(accumulatedRaw) > 0.1);
		});

		const handleWheel = (event: WheelEvent) => {
			if (event.ctrlKey || event.metaKey) return;
			if (Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
			if (shouldIgnoreEventTarget(event.target, event.deltaY)) return;

			const metrics = getScrollMetrics();
			// Normalize line/page wheel modes to approximate pixels
			const deltaMultiplier =
				event.deltaMode === 1 ? 24 : event.deltaMode === 2 ? metrics.viewportHeight * 0.85 : 1;
			const deltaY = event.deltaY * deltaMultiplier;
			if (Math.abs(deltaY) < 0.5) return;

			// Scrolling up (deltaY < 0) pulls content down (+pullDelta)
			const pullDelta = -deltaY * 0.72;
			const nextRaw = nextRubberBandRawOffset({
				currentRaw: accumulatedRaw,
				pullDelta,
				metrics,
			});

			if (nextRaw === accumulatedRaw && nextRaw === 0) return;

			accumulatedRaw = nextRaw;
			setWillChange(true);
			rawY.set(applyRubberBandDamping(accumulatedRaw, maxOverscrollPx));

			clearWheelTimer();
			if (accumulatedRaw === 0) {
				rawY.set(0);
				return;
			}

			wheelSettleTimer = window.setTimeout(() => {
				springBack();
			}, WHEEL_SETTLE_MS);
		};

		const handleTouchStart = (event: TouchEvent) => {
			if (event.touches.length !== 1) return;
			const touch = event.touches[0];
			lastTouchY = touch.clientY;
			lastTouchX = touch.clientX;
			isTouchPulling = false;
			clearWheelTimer();
		};

		const handleTouchMove = (event: TouchEvent) => {
			if (event.touches.length !== 1 || lastTouchY === null || lastTouchX === null) {
				return;
			}
			const touch = event.touches[0];
			const deltaY = touch.clientY - lastTouchY;
			const deltaX = touch.clientX - lastTouchX;
			lastTouchY = touch.clientY;
			lastTouchX = touch.clientX;

			if (!isTouchPulling && Math.abs(deltaX) > Math.abs(deltaY)) return;
			if (shouldIgnoreEventTarget(event.target, -deltaY)) return;

			const metrics = getScrollMetrics();
			const atEdge =
				(deltaY > 0 && isAtTopEdge(metrics)) ||
				(deltaY < 0 && isAtBottomEdge(metrics));

			if (!isTouchPulling && !atEdge) return;

			const nextRaw = nextRubberBandRawOffset({
				currentRaw: accumulatedRaw,
				pullDelta: deltaY * 1.15,
				metrics,
			});

			if (nextRaw === 0 && !isTouchPulling) return;

			isTouchPulling = nextRaw !== 0;
			accumulatedRaw = nextRaw;
			setWillChange(true);
			rawY.set(applyRubberBandDamping(accumulatedRaw, maxOverscrollPx));
		};

		const handleTouchEnd = () => {
			lastTouchY = null;
			lastTouchX = null;
			if (isTouchPulling || accumulatedRaw !== 0) {
				springBack();
			}
		};

		const handleVisibilityOrBlur = () => {
			if (accumulatedRaw !== 0 || rawY.get() !== 0) {
				springBack();
			}
		};

		window.addEventListener('wheel', handleWheel, { passive: true });
		window.addEventListener('touchstart', handleTouchStart, { passive: true });
		window.addEventListener('touchmove', handleTouchMove, { passive: true });
		window.addEventListener('touchend', handleTouchEnd, { passive: true });
		window.addEventListener('touchcancel', handleTouchEnd, { passive: true });
		window.addEventListener('blur', handleVisibilityOrBlur);
		document.addEventListener('visibilitychange', handleVisibilityOrBlur);

		return () => {
			clearWheelTimer();
			unsubscribeSpring();
			setWillChange(false);
			rawY.set(0);
			window.removeEventListener('wheel', handleWheel);
			window.removeEventListener('touchstart', handleTouchStart);
			window.removeEventListener('touchmove', handleTouchMove);
			window.removeEventListener('touchend', handleTouchEnd);
			window.removeEventListener('touchcancel', handleTouchEnd);
			window.removeEventListener('blur', handleVisibilityOrBlur);
			document.removeEventListener('visibilitychange', handleVisibilityOrBlur);
		};
	}, [maxOverscrollPx, rawY, shouldReduceMotion, springY]);

	if (shouldReduceMotion) {
		return <div className={cn('min-w-0', className)}>{children}</div>;
	}

	return (
		<motion.div
			ref={containerRef}
			style={{ y: springY }}
			data-rubber-band-container=""
			className={cn('min-w-0', className)}
		>
			{children}
		</motion.div>
	);
}
