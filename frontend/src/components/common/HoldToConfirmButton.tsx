import {
	useCallback,
	useEffect,
	useId,
	useRef,
	useState,
	type KeyboardEvent,
	type PointerEvent,
	type ReactNode,
} from 'react';
import { useReducedMotion } from 'motion/react';
import { CheckIcon, TrashIcon } from '@/components/icons';
import { cn } from '@/lib/utils';

type HoldStatus = 'idle' | 'holding' | 'confirmed';

export interface HoldToConfirmButtonProps {
	label?: string;
	pendingLabel?: string;
	confirmedLabel?: string;
	holdDurationMs?: number;
	onConfirm: () => void;
	disabled?: boolean;
	isPending?: boolean;
	icon?: ReactNode;
	className?: string;
	'aria-label'?: string;
	'aria-describedby'?: string;
}

const DEFAULT_HOLD_DURATION_MS = 1200;
const CONFIRM_FLASH_MS = 150;
const REWIND_BASE_MS = 220;

export function HoldToConfirmButton({
	label = 'Hold to delete',
	pendingLabel = 'Deleting...',
	confirmedLabel = 'Deleted',
	holdDurationMs = DEFAULT_HOLD_DURATION_MS,
	onConfirm,
	disabled = false,
	isPending = false,
	icon,
	className,
	'aria-label': ariaLabel,
	'aria-describedby': ariaDescribedBy,
}: HoldToConfirmButtonProps) {
	const shouldReduceMotion = useReducedMotion();
	const hintId = useId();
	const [status, setStatus] = useState<HoldStatus>('idle');
	const [announcement, setAnnouncement] = useState('');

	const buttonRef = useRef<HTMLButtonElement>(null);
	const fillLayerRef = useRef<HTMLSpanElement>(null);
	const rafRef = useRef<number | null>(null);
	const confirmTimeoutRef = useRef<number | null>(null);
	const progressRef = useRef(0);
	const statusRef = useRef<HoldStatus>('idle');
	const hasConfirmedRef = useRef(false);
	const activePointerIdRef = useRef<number | null>(null);
	const activeKeyRef = useRef<string | null>(null);
	const wasPendingRef = useRef(isPending);
	const onConfirmRef = useRef(onConfirm);

	useEffect(() => {
		onConfirmRef.current = onConfirm;
	}, [onConfirm]);

	const setHoldStatus = useCallback((next: HoldStatus) => {
		statusRef.current = next;
		setStatus(next);
	}, []);

	const applyVisualProgress = useCallback(
		(progress: number) => {
			const clamped = Math.max(0, Math.min(1, progress));
			progressRef.current = clamped;

			const fillEl = fillLayerRef.current;
			if (!fillEl) return;

			if (shouldReduceMotion) {
				fillEl.style.clipPath = 'none';
				fillEl.style.opacity = String(clamped);
			} else {
				const insetRight = (1 - clamped) * 100;
				fillEl.style.opacity = '1';
				fillEl.style.clipPath = `inset(0 ${insetRight}% 0 0)`;
			}
		},
		[shouldReduceMotion],
	);

	const cancelFrame = useCallback(() => {
		if (rafRef.current !== null) {
			cancelAnimationFrame(rafRef.current);
			rafRef.current = null;
		}
	}, []);

	const clearConfirmTimeout = useCallback(() => {
		if (confirmTimeoutRef.current !== null) {
			window.clearTimeout(confirmTimeoutRef.current);
			confirmTimeoutRef.current = null;
		}
	}, []);

	const rewind = useCallback(() => {
		cancelFrame();
		const startProgress = progressRef.current;
		if (startProgress <= 0) {
			applyVisualProgress(0);
			return;
		}

		const rewindDuration = Math.max(110, startProgress * REWIND_BASE_MS);
		const startTime = performance.now();

		const step = (now: number) => {
			const elapsed = now - startTime;
			const t = Math.min(1, elapsed / rewindDuration);
			const eased = 1 - Math.pow(1 - t, 3);
			const next = startProgress * (1 - eased);
			applyVisualProgress(next);

			if (t < 1 && statusRef.current === 'idle') {
				rafRef.current = requestAnimationFrame(step);
			} else if (statusRef.current === 'idle') {
				applyVisualProgress(0);
				rafRef.current = null;
			}
		};

		rafRef.current = requestAnimationFrame(step);
	}, [applyVisualProgress, cancelFrame]);

	const cancelHold = useCallback(
		(announceCancel = true) => {
			activePointerIdRef.current = null;
			activeKeyRef.current = null;
			if (statusRef.current !== 'holding') return;

			setHoldStatus('idle');
			if (announceCancel) {
				setAnnouncement('Hold cancelled.');
			}
			rewind();
		},
		[rewind, setHoldStatus],
	);

	const completeHold = useCallback(() => {
		if (hasConfirmedRef.current) return;
		hasConfirmedRef.current = true;
		activePointerIdRef.current = null;
		activeKeyRef.current = null;
		cancelFrame();
		applyVisualProgress(1);
		setHoldStatus('confirmed');
		setAnnouncement('Confirmed.');

		clearConfirmTimeout();
		confirmTimeoutRef.current = window.setTimeout(() => {
			confirmTimeoutRef.current = null;
			onConfirmRef.current();
		}, CONFIRM_FLASH_MS);
	}, [applyVisualProgress, cancelFrame, clearConfirmTimeout, setHoldStatus]);

	const startHold = useCallback(() => {
		if (disabled || isPending || hasConfirmedRef.current) return;
		if (statusRef.current === 'holding') return;

		cancelFrame();
		clearConfirmTimeout();
		setHoldStatus('holding');
		setAnnouncement('Keep holding to confirm.');

		const startProgress = progressRef.current;
		const remainingDuration = Math.max(
			100,
			holdDurationMs * (1 - startProgress),
		);
		const startTime = performance.now();

		const step = (now: number) => {
			if (statusRef.current !== 'holding') return;
			const elapsed = now - startTime;
			const next = Math.min(
				1,
				startProgress + (elapsed / remainingDuration) * (1 - startProgress),
			);
			applyVisualProgress(next);

			if (next >= 1) {
				completeHold();
				return;
			}
			rafRef.current = requestAnimationFrame(step);
		};

		rafRef.current = requestAnimationFrame(step);
	}, [
		applyVisualProgress,
		cancelFrame,
		clearConfirmTimeout,
		completeHold,
		disabled,
		holdDurationMs,
		isPending,
		setHoldStatus,
	]);

	useEffect(() => {
		if (wasPendingRef.current && !isPending) {
			hasConfirmedRef.current = false;
			setHoldStatus('idle');
			applyVisualProgress(0);
		}
		wasPendingRef.current = isPending;
	}, [applyVisualProgress, isPending, setHoldStatus]);

	useEffect(() => {
		const handleWindowBlur = () => {
			cancelHold(false);
		};
		window.addEventListener('blur', handleWindowBlur);
		return () => {
			window.removeEventListener('blur', handleWindowBlur);
			cancelFrame();
			clearConfirmTimeout();
		};
	}, [cancelFrame, cancelHold, clearConfirmTimeout]);

	useEffect(() => {
		applyVisualProgress(isPending || status === 'confirmed' ? 1 : progressRef.current);
	}, [applyVisualProgress, isPending, status]);

	const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
		if (disabled || isPending || hasConfirmedRef.current) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;

		activePointerIdRef.current = event.pointerId;
		startHold();
	};

	const handlePointerUp = (event: PointerEvent<HTMLButtonElement>) => {
		if (activePointerIdRef.current !== event.pointerId) return;
		cancelHold();
	};

	const handlePointerLeave = (event: PointerEvent<HTMLButtonElement>) => {
		if (activePointerIdRef.current !== event.pointerId) return;
		cancelHold();
	};

	const handlePointerCancel = (event: PointerEvent<HTMLButtonElement>) => {
		if (activePointerIdRef.current !== event.pointerId) return;
		cancelHold();
	};

	const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
		if (disabled || isPending || hasConfirmedRef.current) return;

		if (event.key === 'Escape' && statusRef.current === 'holding') {
			event.stopPropagation();
			cancelHold();
			return;
		}

		if (event.key !== ' ' && event.key !== 'Enter') return;
		event.preventDefault();
		if (event.repeat) return;

		activeKeyRef.current = event.key;
		startHold();
	};

	const handleKeyUp = (event: KeyboardEvent<HTMLButtonElement>) => {
		if (activeKeyRef.current !== event.key) return;
		event.preventDefault();
		cancelHold();
	};

	const handleBlur = () => {
		cancelHold(false);
	};

	const isInteractionLocked = disabled || isPending;
	const isHolding = status === 'holding';
	const isConfirmed = status === 'confirmed';

	const displayedIcon = isConfirmed ? (
		<CheckIcon size={16} aria-hidden="true" />
	) : isPending ? (
		<span
			aria-hidden="true"
			className="size-3.5 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none"
		/>
	) : (
		(icon ?? <TrashIcon size={16} aria-hidden="true" />)
	);

	const displayedLabel = isPending
		? pendingLabel
		: isConfirmed
			? confirmedLabel
			: label;

	const secondsText = (holdDurationMs / 1000).toFixed(1).replace(/\.0$/, '');
	const describedBy = [ariaDescribedBy, hintId].filter(Boolean).join(' ');

	return (
		<>
			<button
				ref={buttonRef}
				type="button"
				data-slot="hold-confirm-button"
				data-state={isPending ? 'pending' : status}
				disabled={isInteractionLocked}
				aria-busy={isPending || undefined}
				aria-label={ariaLabel}
				aria-describedby={describedBy}
				onPointerDown={handlePointerDown}
				onPointerUp={handlePointerUp}
				onPointerLeave={handlePointerLeave}
				onPointerCancel={handlePointerCancel}
				onLostPointerCapture={handlePointerCancel}
				onKeyDown={handleKeyDown}
				onKeyUp={handleKeyUp}
				onBlur={handleBlur}
				onContextMenu={(e) => {
					if (statusRef.current === 'holding') {
						e.preventDefault();
					}
				}}
				className={cn(
					'relative inline-flex min-h-11 shrink-0 select-none items-center justify-center overflow-hidden rounded-[3px] border px-4 text-sm font-medium whitespace-nowrap outline-none touch-none sm:min-h-9',
					'border-[var(--destructive)]/30 bg-[var(--destructive)]/10 text-[var(--destructive)]',
					'hover:border-[var(--destructive)]/50 hover:bg-[var(--destructive)]/15',
					'focus-visible:border-[var(--destructive)] focus-visible:ring-3 focus-visible:ring-[var(--destructive)]/30',
					'transition-[background-color,border-color,transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]',
					'disabled:pointer-events-none disabled:opacity-60',
					!shouldReduceMotion && isHolding && 'scale-[0.985] border-[var(--destructive)]/70',
					(isConfirmed || isPending) &&
						'border-[var(--destructive)] bg-[var(--destructive)] text-[var(--destructive-foreground)]',
					className,
				)}
			>
				<span
					className={cn(
						'inline-flex items-center justify-center gap-2',
						(isConfirmed || isPending) && 'text-[var(--destructive-foreground)]',
					)}
				>
					{displayedIcon}
					<span>{displayedLabel}</span>
				</span>

				<span
					ref={fillLayerRef}
					aria-hidden="true"
					style={
						shouldReduceMotion
							? { opacity: isPending || isConfirmed ? 1 : 0 }
							: {
									clipPath:
										isPending || isConfirmed
											? 'inset(0 0% 0 0)'
											: 'inset(0 100% 0 0)',
								}
					}
					className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 bg-[var(--destructive)] px-4 text-sm font-medium text-[var(--destructive-foreground)]"
				>
					{displayedIcon}
					<span>{displayedLabel}</span>
				</span>
			</button>

			<span id={hintId} className="sr-only">
				Press and hold for {secondsText} seconds, or hold Enter or Space, to
				confirm.
			</span>
			<span className="sr-only" aria-live="polite" aria-atomic="true">
				{announcement}
			</span>
		</>
	);
}
