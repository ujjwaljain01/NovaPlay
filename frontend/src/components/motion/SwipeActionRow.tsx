import {
	useCallback,
	useEffect,
	useRef,
	useState,
	type FocusEvent,
	type KeyboardEvent,
	type MouseEvent,
	type PointerEvent,
	type ReactNode,
} from 'react';
import {
	animate,
	motion,
	useMotionValue,
	useReducedMotion,
	useTransform,
} from 'motion/react';
import { cn } from '@/lib/utils';
import {
	computeSwipeOffset,
	computeSwipePeekDistance,
	isHorizontalSwipeLock,
	isSwipePeekRowVisible,
	shouldOpenSwipeTray,
	SWIPE_ACTION_WIDTH_PX,
	SWIPE_LOCK_DISTANCE_PX,
	SWIPE_PEEK_DELAY_MS,
	SWIPE_PEEK_HOLD_MS,
	SWIPE_PEEK_ROOT_MARGIN,
	SWIPE_PEEK_VIEWPORT_THRESHOLD,
} from './swipe-action.utils';

export interface SwipeActionItem {
	id: string;
	label: string;
	icon: ReactNode;
	variant?: 'default' | 'primary' | 'destructive';
	disabled?: boolean;
	ariaLabel?: string;
	onClick: () => void;
}

export interface SwipeActionRowProps {
	actions: SwipeActionItem[];
	isOpen?: boolean;
	onOpenChange?: (open: boolean) => void;
	disabled?: boolean;
	actionWidth?: number;
	actionsAriaLabel?: string;
	playPeekHint?: boolean;
	onPeekComplete?: () => void;
	className?: string;
	children: ReactNode;
}

const SWIPE_SNAP_SPRING = {
	type: 'spring' as const,
	stiffness: 460,
	damping: 38,
	mass: 0.72,
};

const SWIPE_PEEK_OUT_TRANSITION = {
	duration: 0.36,
	ease: [0.22, 1, 0.36, 1] as const,
};

const SWIPE_PEEK_RETURN_SPRING = {
	type: 'spring' as const,
	stiffness: 320,
	damping: 24,
	mass: 0.85,
};

function isInteractiveSwipeExclude(target: EventTarget | null): boolean {
	if (!(target instanceof Element)) return false;
	return Boolean(
		target.closest(
			'[data-no-swipe="true"], [data-drag-handle="true"], button, input, textarea, select, [role="button"], [role="switch"]',
		),
	);
}

export function SwipeActionRow({
	actions,
	isOpen: controlledOpen,
	onOpenChange,
	disabled = false,
	actionWidth = SWIPE_ACTION_WIDTH_PX,
	actionsAriaLabel = 'Row actions',
	playPeekHint = false,
	onPeekComplete,
	className,
	children,
}: SwipeActionRowProps) {
	const shouldReduceMotion = useReducedMotion();
	const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
	const [isSwiping, setIsSwiping] = useState(false);
	const [isPeeking, setIsPeeking] = useState(false);
	const [isTrayVisible, setIsTrayVisible] = useState(false);
	const [isInViewport, setIsInViewport] = useState(
		() => typeof IntersectionObserver === 'undefined',
	);

	const isOpen = controlledOpen ?? uncontrolledOpen;
	const trayWidth = actions.length * actionWidth;
	const isEnabled = !disabled && actions.length > 0;
	const effectiveSwiping = isEnabled && isSwiping;
	const effectiveOpen = isEnabled && isOpen;
	const effectivePeeking = isEnabled && isPeeking;
	const showTray =
		isEnabled &&
		(effectiveSwiping || effectiveOpen || effectivePeeking || isTrayVisible);

	const x = useMotionValue(0);
	const actionOpacity = useTransform(x, (val) => {
		if (trayWidth <= 0) return 0;
		const progress = Math.min(1, Math.max(0, -val / trayWidth));
		return 0.4 + 0.6 * progress;
	});
	const actionScale = useTransform(x, (val) => {
		if (trayWidth <= 0 || shouldReduceMotion) return 1;
		const progress = Math.min(1, Math.max(0, -val / trayWidth));
		return 0.88 + 0.12 * progress;
	});

	const containerRef = useRef<HTMLDivElement | null>(null);
	const animationRef = useRef<ReturnType<typeof animate> | null>(null);
	const peekDelayTimerRef = useRef<number | null>(null);
	const peekHoldTimerRef = useRef<number | null>(null);
	const peekStartedRef = useRef(false);
	const onPeekCompleteRef = useRef(onPeekComplete);
	const suppressClickRef = useRef(false);
	const gestureRef = useRef<{
		pointerId: number;
		startX: number;
		startY: number;
		startOffset: number;
		lastX: number;
		lastTime: number;
		velocityX: number;
		axis: 'none' | 'horizontal' | 'vertical';
		hasMoved: boolean;
	} | null>(null);

	const setOpenState = useCallback(
		(nextOpen: boolean) => {
			if (controlledOpen === undefined) {
				setUncontrolledOpen(nextOpen);
			}
			onOpenChange?.(nextOpen);
		},
		[controlledOpen, onOpenChange],
	);

	const animateTo = useCallback(
		(target: number, onDone?: () => void) => {
			animationRef.current?.stop();
			if (shouldReduceMotion) {
				x.set(target);
				onDone?.();
				return;
			}
			animationRef.current = animate(x, target, {
				...SWIPE_SNAP_SPRING,
				onComplete: onDone,
			});
		},
		[shouldReduceMotion, x],
	);

	useEffect(() => {
		onPeekCompleteRef.current = onPeekComplete;
	}, [onPeekComplete]);

	const clearPeekDelayTimer = useCallback(() => {
		if (peekDelayTimerRef.current !== null) {
			window.clearTimeout(peekDelayTimerRef.current);
			peekDelayTimerRef.current = null;
		}
	}, []);

	const clearPeekTimers = useCallback(() => {
		clearPeekDelayTimer();
		if (peekHoldTimerRef.current !== null) {
			window.clearTimeout(peekHoldTimerRef.current);
			peekHoldTimerRef.current = null;
		}
	}, [clearPeekDelayTimer]);

	const cancelPeek = useCallback(() => {
		clearPeekTimers();
		setIsPeeking(false);
	}, [clearPeekTimers]);

	useEffect(() => {
		if (
			!playPeekHint ||
			!isEnabled ||
			effectiveOpen ||
			shouldReduceMotion ||
			peekStartedRef.current
		) {
			return;
		}

		const node = containerRef.current;
		if (!node || typeof IntersectionObserver === 'undefined') {
			return;
		}

		const observer = new IntersectionObserver(
			(entries) => {
				const entry = entries[0];
				if (!entry) return;
				const visible = isSwipePeekRowVisible({
					isIntersecting: entry.isIntersecting,
					intersectionRatio: entry.intersectionRatio,
					intersectionHeight: entry.intersectionRect.height,
					rootHeight: entry.rootBounds?.height,
					boundingHeight: entry.boundingClientRect.height,
				});
				setIsInViewport(visible);
			},
			{
				threshold: [0, SWIPE_PEEK_VIEWPORT_THRESHOLD, 0.5],
				rootMargin: SWIPE_PEEK_ROOT_MARGIN,
			},
		);

		observer.observe(node);
		return () => {
			observer.disconnect();
		};
	}, [effectiveOpen, isEnabled, playPeekHint, shouldReduceMotion]);

	useEffect(() => {
		if (!isEnabled) {
			clearPeekTimers();
			animationRef.current?.stop();
			x.set(0);
			gestureRef.current = null;
			return;
		}

		if (effectiveOpen) {
			clearPeekTimers();
			animateTo(-trayWidth);
		} else if (!gestureRef.current && !isPeeking) {
			animateTo(0, () => {
				setIsTrayVisible(false);
			});
		}
	}, [animateTo, clearPeekTimers, effectiveOpen, isEnabled, isPeeking, trayWidth, x]);

	useEffect(() => {
		if (
			!playPeekHint ||
			!isEnabled ||
			!isInViewport ||
			effectiveOpen ||
			shouldReduceMotion ||
			peekStartedRef.current
		) {
			return;
		}

		const peekDistance = computeSwipePeekDistance(trayWidth);
		if (peekDistance <= 0) return;

		peekDelayTimerRef.current = window.setTimeout(() => {
			peekDelayTimerRef.current = null;
			if (gestureRef.current || peekStartedRef.current) return;
			peekStartedRef.current = true;
			setIsPeeking(true);
			setIsTrayVisible(true);

			animationRef.current?.stop();
			animationRef.current = animate(x, -peekDistance, {
				...SWIPE_PEEK_OUT_TRANSITION,
				onComplete: () => {
					peekHoldTimerRef.current = window.setTimeout(() => {
						peekHoldTimerRef.current = null;
						animationRef.current = animate(x, 0, {
							...SWIPE_PEEK_RETURN_SPRING,
							onComplete: () => {
								setIsPeeking(false);
								setIsTrayVisible(false);
								onPeekCompleteRef.current?.();
							},
						});
					}, SWIPE_PEEK_HOLD_MS);
				},
			});
		}, SWIPE_PEEK_DELAY_MS);

		return () => {
			if (!peekStartedRef.current) {
				clearPeekDelayTimer();
			}
		};
	}, [clearPeekDelayTimer, effectiveOpen, isEnabled, isInViewport, playPeekHint, shouldReduceMotion, trayWidth, x]);

	useEffect(() => {
		return () => {
			clearPeekTimers();
			animationRef.current?.stop();
		};
	}, [clearPeekTimers]);

	if (actions.length === 0) {
		return <div className={className}>{children}</div>;
	}

	const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
		if (!isEnabled) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		if (isInteractiveSwipeExclude(event.target)) return;

		cancelPeek();
		peekStartedRef.current = true;
		animationRef.current?.stop();
		suppressClickRef.current = false;

		gestureRef.current = {
			pointerId: event.pointerId,
			startX: event.clientX,
			startY: event.clientY,
			startOffset: x.get(),
			lastX: event.clientX,
			lastTime: event.timeStamp,
			velocityX: 0,
			axis: 'none',
			hasMoved: false,
		};
	};

	const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
		const gesture = gestureRef.current;
		if (!gesture || gesture.pointerId !== event.pointerId) return;

		const deltaX = event.clientX - gesture.startX;
		const deltaY = event.clientY - gesture.startY;

		if (gesture.axis === 'none') {
			if (isHorizontalSwipeLock(deltaX, deltaY)) {
				gesture.axis = 'horizontal';
				gesture.hasMoved = true;
				suppressClickRef.current = true;
				setIsSwiping(true);
				setIsTrayVisible(true);
				event.currentTarget.setPointerCapture?.(event.pointerId);
			} else if (
				Math.abs(deltaY) >= SWIPE_LOCK_DISTANCE_PX &&
				Math.abs(deltaY) >= Math.abs(deltaX)
			) {
				gesture.axis = 'vertical';
				gestureRef.current = null;
				return;
			} else {
				return;
			}
		}

		if (gesture.axis !== 'horizontal') return;

		const dt = event.timeStamp - gesture.lastTime;
		if (dt > 0) {
			gesture.velocityX = (event.clientX - gesture.lastX) / dt;
			gesture.lastX = event.clientX;
			gesture.lastTime = event.timeStamp;
		}

		const nextOffset = computeSwipeOffset({
			deltaX,
			startOffset: gesture.startOffset,
			trayWidth,
		});
		x.set(nextOffset);
	};

	const finishGesture = (event: PointerEvent<HTMLDivElement>, cancelled = false) => {
		const gesture = gestureRef.current;
		if (!gesture || gesture.pointerId !== event.pointerId) return;

		const wasHorizontal = gesture.axis === 'horizontal';
		const velocityX = cancelled ? 0 : gesture.velocityX;
		gestureRef.current = null;

		if (!wasHorizontal) return;

		if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
			event.currentTarget.releasePointerCapture(event.pointerId);
		}
		setIsSwiping(false);

		const openNext = cancelled
			? false
			: shouldOpenSwipeTray({
					offset: x.get(),
					velocityX,
					trayWidth,
				});

		setOpenState(openNext);
		if (openNext) {
			setIsTrayVisible(true);
			animateTo(-trayWidth);
		} else {
			animateTo(0, () => {
				setIsTrayVisible(false);
			});
		}
	};

	const handleClickCapture = (event: MouseEvent<HTMLDivElement>) => {
		if (suppressClickRef.current) {
			suppressClickRef.current = false;
			event.preventDefault();
			event.stopPropagation();
			return;
		}

		// Tapping the foreground card while the tray is open dismisses it first.
		if (isOpen && !isInteractiveSwipeExclude(event.target)) {
			event.preventDefault();
			event.stopPropagation();
			setOpenState(false);
		}
	};

	const handleTrayFocus = () => {
		if (!isEnabled) return;
		cancelPeek();
		peekStartedRef.current = true;
		setIsTrayVisible(true);
		if (!isOpen) {
			setOpenState(true);
		}
	};

	const handleContainerBlur = (event: FocusEvent<HTMLDivElement>) => {
		if (!isOpen) return;
		const nextFocus = event.relatedTarget;
		if (
			nextFocus instanceof Node &&
			containerRef.current?.contains(nextFocus)
		) {
			return;
		}
		setOpenState(false);
	};

	const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		if (event.key === 'Escape' && isOpen) {
			event.stopPropagation();
			setOpenState(false);
		}
	};

	const showOverflowClip = showTray;

	return (
		<div
			ref={containerRef}
			data-swipe-open={effectiveOpen ? 'true' : undefined}
			data-swiping={effectiveSwiping ? 'true' : undefined}
			data-swipe-peeking={effectivePeeking ? 'true' : undefined}
			onBlur={handleContainerBlur}
			onKeyDown={handleKeyDown}
			className={cn(
				'relative rounded-[3px]',
				showOverflowClip ? 'overflow-hidden' : 'overflow-visible',
				className,
			)}
		>
			<div
				role="group"
				aria-label={actionsAriaLabel}
				onFocus={handleTrayFocus}
				className={cn(
					'absolute inset-y-0 right-0 z-0 flex items-stretch',
					showTray
						? 'opacity-100 pointer-events-auto'
						: 'opacity-0 pointer-events-none',
				)}
				style={{ width: trayWidth }}
			>
				{actions.map((action) => {
					const variantClasses =
						action.variant === 'destructive'
							? 'bg-[var(--destructive)] text-[var(--destructive-foreground)] hover:opacity-90'
							: action.variant === 'primary'
								? 'bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90'
								: 'border-l border-[var(--border)] bg-[var(--secondary)] text-[var(--foreground)] hover:bg-[var(--accent)]';

					return (
						<button
							key={action.id}
							type="button"
							disabled={action.disabled || disabled}
							aria-label={action.ariaLabel ?? action.label}
							onClick={() => {
								setOpenState(false);
								action.onClick();
							}}
							style={{ width: actionWidth }}
							className={cn(
								'flex min-h-11 shrink-0 flex-col items-center justify-center gap-1 rounded-none px-1.5 text-[11px] font-medium transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-50',
								variantClasses,
							)}
						>
							<motion.span
								style={{ opacity: actionOpacity, scale: actionScale }}
								className="flex flex-col items-center justify-center gap-1"
							>
								<span aria-hidden="true">{action.icon}</span>
								<span className="leading-none">{action.label}</span>
							</motion.span>
						</button>
					);
				})}
			</div>

			<motion.div
				style={{
					x,
					willChange:
						effectiveSwiping || effectivePeeking ? 'transform' : 'auto',
				}}
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={(event) => finishGesture(event, false)}
				onPointerCancel={(event) => finishGesture(event, true)}
				onClickCapture={handleClickCapture}
				className={cn(
					'relative z-[1] touch-pan-y select-text',
					effectiveSwiping && 'select-none',
				)}
			>
				{children}
			</motion.div>
		</div>
	);
}
