import type { RefObject } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { CommentListSkeleton } from '@/features/comments/components/CommentListSkeleton';

interface TweetWatchSkeletonProps {
	cardRef?: RefObject<HTMLDivElement | null>;
}

/**
 * Single tweet detail + comment thread skeleton matching TweetWatchPage.
 */
export function TweetWatchSkeleton({ cardRef }: TweetWatchSkeletonProps = {}) {
	return (
		<div
			role="status"
			aria-busy="true"
			aria-label="Loading tweet"
			className="space-y-6"
		>
			<span className="sr-only">Loading tweet</span>

			<div
				ref={cardRef}
				aria-hidden="true"
				className="rounded-[4px] border border-[var(--border)] bg-[var(--card)] p-6 space-y-4"
			>
				<div className="flex items-center gap-3">
					<Skeleton className="h-10 w-10 shrink-0 rounded-full bg-[var(--skeleton)]" />
					<div className="space-y-1.5">
						<Skeleton className="h-4 w-32 rounded-[3px] bg-[var(--skeleton)]" />
						<Skeleton className="h-3 w-20 rounded-[3px] bg-[var(--skeleton)]" />
					</div>
				</div>
				<div className="space-y-2">
					<Skeleton className="h-4 w-full rounded-[3px] bg-[var(--skeleton)]" />
					<Skeleton className="h-4 w-5/6 rounded-[3px] bg-[var(--skeleton)]" />
					<Skeleton className="h-4 w-2/3 rounded-[3px] bg-[var(--skeleton)]" />
				</div>
				<div className="flex items-center gap-4 border-t border-[var(--border)]/50 pt-3">
					<Skeleton className="h-8 w-16 rounded-[3px] bg-[var(--skeleton)]" />
					<Skeleton className="h-8 w-16 rounded-[3px] bg-[var(--skeleton)]" />
					<Skeleton className="h-8 w-16 rounded-[3px] bg-[var(--skeleton)]" />
				</div>
			</div>

			<div aria-hidden="true" className="space-y-4">
				<Skeleton className="h-5 w-28 rounded-[3px] bg-[var(--skeleton)]" />
				<Skeleton className="h-16 w-full rounded-[3px] bg-[var(--skeleton)]" />
				<CommentListSkeleton count={3} />
			</div>
		</div>
	);
}
