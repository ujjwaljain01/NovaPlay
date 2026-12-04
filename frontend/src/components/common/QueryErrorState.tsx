import type { ReactNode } from 'react';
import { useReducedMotion } from 'motion/react';
import { ArrowClockwiseIcon, WarningCircleIcon } from '@/components/icons';
import { EmptyState } from '@/components/common/EmptyState';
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
	className?: string;
}

/**
 * Standardized error recovery block for TanStack Query-backed views.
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
	className,
}: QueryErrorStateProps) {
	const shouldReduceMotion = useReducedMotion();

	return (
		<div role="alert" className={className}>
			<EmptyState
				icon={
					icon ?? (
						<WarningCircleIcon
							size={40}
							aria-hidden="true"
							className="text-[var(--destructive)]"
						/>
					)
				}
				title={title}
				description={description}
				action={
					<div className="flex flex-wrap items-center justify-center gap-2.5">
						<Button
							type="button"
							variant="default"
							size="default"
							onClick={onRetry}
							disabled={isRetrying}
							aria-busy={isRetrying}
							className="min-h-11 gap-2 rounded-[3px] px-5 sm:min-h-9"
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
				}
			/>
		</div>
	);
}
