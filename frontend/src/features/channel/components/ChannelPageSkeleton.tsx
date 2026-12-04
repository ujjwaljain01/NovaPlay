import { Skeleton } from '@/components/ui/skeleton';
import { VideoGridSkeleton } from '@/features/videos/components/VideoGridSkeleton';

/**
 * Channel banner, profile header, tab strip, and 3-column video grid skeleton.
 */
export function ChannelPageSkeleton() {
	return (
		<div
			role="status"
			aria-busy="true"
			aria-label="Loading channel"
			className="space-y-6"
		>
			<span className="sr-only">Loading channel</span>

			<div
				aria-hidden="true"
				className="overflow-hidden rounded-[4px] border border-[var(--border)] bg-[var(--card)]"
			>
				<Skeleton className="h-36 w-full rounded-none bg-[var(--skeleton)] sm:h-48 lg:h-56" />
				<div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
					<div className="flex items-center gap-4">
						<Skeleton className="h-20 w-20 shrink-0 rounded-full bg-[var(--skeleton)] sm:h-24 sm:w-24" />
						<div className="space-y-2">
							<Skeleton className="h-6 w-44 rounded-[3px] bg-[var(--skeleton)]" />
							<Skeleton className="h-4 w-28 rounded-[3px] bg-[var(--skeleton)]" />
							<Skeleton className="h-3.5 w-36 rounded-[3px] bg-[var(--skeleton)]" />
						</div>
					</div>
					<Skeleton className="h-10 w-28 shrink-0 rounded-[3px] bg-[var(--skeleton)]" />
				</div>
			</div>

			<div
				aria-hidden="true"
				className="flex items-center gap-2 border-b border-[var(--border)] pb-3"
			>
				<Skeleton className="h-8 w-20 rounded-[3px] bg-[var(--skeleton)]" />
				<Skeleton className="h-8 w-20 rounded-[3px] bg-[var(--skeleton)]" />
				<Skeleton className="h-8 w-24 rounded-[3px] bg-[var(--skeleton)]" />
			</div>

			<div aria-hidden="true">
				<VideoGridSkeleton count={6} ariaLabel="Loading channel videos" />
			</div>
		</div>
	);
}
