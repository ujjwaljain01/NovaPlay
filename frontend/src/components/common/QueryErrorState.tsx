import type { ReactNode } from 'react';
import { useReducedMotion } from 'motion/react';
import { ArrowClockwiseIcon, WarningCircleIcon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface QueryErrorStateProps {
	title: string;
	description?: string;
	icon?: ReactNode;
	onRetry: () => void;
	isRetrying?: boolean;
	retryLabel?: string;
	retryingLabel?: string;
	secondaryAction?: ReactNode;
	compact?: boolean;
	className?: string;
}

/**
 * Standardized error recovery card for TanStack Query-backed views.
 * Disables and marks the retry trigger busy while a refetch is in flight.
 */
export function QueryErrorState({
	title,
	description = 'Please check your connection or try again in a moment.',
	icon,
	onRetry,
	isRetrying = false,
	retryLabel = 'Try again',
	retryingLabel = 'Retrying...',
	secondaryAction,
	compact = false,
	className,
}: QueryErrorStateProps) {
	const shouldReduceMotion = useReducedMotion();

	return (
		<div
			role="alert"
			className={cn(
				'flex flex-col items-center justify-center rounded-[4px] border border-[var(--border)] bg-[var(--card)] text-center',
				compact ? 'px-5 py-9' : 'px-6 py-12',
				className,
			)}
		>
			<div className="mb-3.5 flex h-11 w-11 items-center justify-center rounded-[4px] bg-[var(--destructive)]/10 text-[var(--destructive)]">
				{icon ?? <WarningCircleIcon size={24} aria-hidden="true" />}
			</div>
			<h3 className="section-title text-[var(--foreground)]">{title}</h3>
			{description ? (
				<p className="mt-1.5 max-w-md text-sm text-[var(--muted-foreground)]">
					{description}
				</p>
			) : null}
			<div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
				<Button
					type="button"
					variant="default"
					size="default"
					onClick={onRetry}
					disabled={isRetrying}
					aria-busy={isRetrying}
					className="min-h-11 gap-2 rounded-[3px] px-5 transition-transform duration-150 active:scale-[0.98] sm:min-h-9"
				>
					<ArrowClockwiseIcon
						size={16}
						aria-hidden="true"
						className={cn(
							isRetrying && !shouldReduceMotion && 'animate-spin',
						)}
					/>
					<span>{isRetrying ? retryingLabel : retryLabel}</span>
				</Button>
				{secondaryAction}
			</div>
		</div>
	);
}
