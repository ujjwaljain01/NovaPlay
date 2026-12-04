import { forwardRef } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { useRoutePrefetch } from '@/hooks/useRoutePrefetch';
import { cn } from '@/lib/utils';
import { composePrefetchHandlers } from '@/routes/route-prefetch-core';

export interface PrefetchLinkProps extends LinkProps {
	prefetchDisabled?: boolean;
	prefetchDelayMs?: number;
}

/**
 * Composable React Router Link wrapper that triggers route chunk and TanStack Query
 * prefetching on hover and keyboard focus.
 */
export const PrefetchLink = forwardRef<HTMLAnchorElement, PrefetchLinkProps>(
	function PrefetchLink(
		{
			to,
			className,
			prefetchDisabled = false,
			prefetchDelayMs,
			onMouseEnter,
			onMouseLeave,
			onFocus,
			onBlur,
			...props
		},
		ref,
	) {
		const prefetchHandlers = useRoutePrefetch(to, {
			disabled: prefetchDisabled,
			delayMs: prefetchDelayMs,
		});

		const mergedHandlers = composePrefetchHandlers(prefetchHandlers, {
			onMouseEnter,
			onMouseLeave,
			onFocus,
			onBlur,
		});

		return (
			<Link
				ref={ref}
				to={to}
				className={cn(
					'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--background)]',
					className,
				)}
				{...props}
				{...mergedHandlers}
			/>
		);
	},
);
