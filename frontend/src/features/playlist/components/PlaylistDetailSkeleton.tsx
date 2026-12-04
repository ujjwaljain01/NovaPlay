import { Skeleton } from '@/components/ui/skeleton';

export interface PlaylistDetailSkeletonProps {
	rowCount?: number;
	ariaLabel?: string;
}

/**
 * Header + ordered video rows skeleton matching PlaylistDetailPage and WatchLaterPage.
 */
export function PlaylistDetailSkeleton({
	rowCount = 4,
	ariaLabel = 'Loading playlist',
}: PlaylistDetailSkeletonProps) {
	return (
		<div
			role="status"
			aria-busy="true"
			aria-label={ariaLabel}
			className="space-y-6"
		>
			<span className="sr-only">{ariaLabel}</span>

			<div
				aria-hidden="true"
				className="flex flex-col gap-4 rounded-[3px] border border-[var(--border)] bg-[var(--card)] p-5 sm:flex-row sm:items-start sm:justify-between"
			>
				<div className="min-w-0 flex-1 space-y-2.5">
					<Skeleton className="h-6 w-56 rounded-[3px] bg-[var(--skeleton)]" />
					<Skeleton className="h-4 w-full max-w-md rounded-[3px] bg-[var(--skeleton)]" />
					<div className="flex items-center gap-2 pt-1">
						<Skeleton className="h-3.5 w-16 rounded-[3px] bg-[var(--skeleton)]" />
						<Skeleton className="h-5 w-14 rounded-[2px] bg-[var(--skeleton)]" />
					</div>
				</div>
				<Skeleton className="h-8 w-20 shrink-0 rounded-[3px] bg-[var(--skeleton)]" />
			</div>

			<div aria-hidden="true" className="space-y-2.5">
				{Array.from({ length: rowCount }).map((_, index) => (
					<div
						key={index}
						className="flex items-center gap-3 rounded-[3px] border border-[var(--border)] bg-[var(--card)] p-2.5"
					>
						<Skeleton className="aspect-video w-28 shrink-0 rounded-[4px] bg-[var(--skeleton)] sm:w-36" />
						<div className="min-w-0 flex-1 space-y-2">
							<Skeleton className="h-4 w-3/4 rounded-[3px] bg-[var(--skeleton)]" />
							<Skeleton className="h-3.5 w-1/3 rounded-[3px] bg-[var(--skeleton)]" />
						</div>
						<Skeleton className="h-8 w-8 shrink-0 rounded-[3px] bg-[var(--skeleton)]" />
					</div>
				))}
			</div>
		</div>
	);
}
