import { Skeleton } from '@/components/ui/skeleton';

export interface CommentListSkeletonProps {
	count?: number;
}

/**
 * Threaded comment list skeleton matching CommentItem rows.
 */
export function CommentListSkeleton({ count = 3 }: CommentListSkeletonProps) {
	return (
		<div
			role="status"
			aria-busy="true"
			aria-label="Loading comments"
			className="divide-y divide-border/40"
		>
			<span className="sr-only">Loading comments</span>
			<div aria-hidden="true" className="space-y-4">
				{Array.from({ length: count }).map((_, index) => (
					<div key={index} className="flex gap-3 py-3 first:pt-0">
						<Skeleton className="h-9 w-9 shrink-0 rounded-full bg-[var(--skeleton)]" />
						<div className="flex-1 space-y-2">
							<div className="flex items-center gap-2">
								<Skeleton className="h-3.5 w-24 rounded-[3px] bg-[var(--skeleton)]" />
								<Skeleton className="h-3 w-14 rounded-[3px] bg-[var(--skeleton)]" />
							</div>
							<Skeleton className="h-3.5 w-full rounded-[3px] bg-[var(--skeleton)]" />
							<Skeleton className="h-3.5 w-3/4 rounded-[3px] bg-[var(--skeleton)]" />
						</div>
					</div>
				))}
			</div>
		</div>
	);
}
