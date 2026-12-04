import { Skeleton } from '@/components/ui/skeleton';
import { CONTENT_GRID_CLASSES } from '@/constants/content-grid';

export interface PlaylistGridSkeletonProps {
	count?: number;
	ariaLabel?: string;
}

/**
 * 3-column playlist card grid skeleton matching PlaylistsPage and ChannelPlaylistsPanel.
 */
export function PlaylistGridSkeleton({
	count = 6,
	ariaLabel = 'Loading playlists',
}: PlaylistGridSkeletonProps) {
	return (
		<div role="status" aria-busy="true" aria-label={ariaLabel}>
			<span className="sr-only">{ariaLabel}</span>
			<div aria-hidden="true" className={CONTENT_GRID_CLASSES.PLAYLIST}>
				{Array.from({ length: count }).map((_, index) => (
					<div
						key={index}
						className="playlist-card flex flex-col overflow-hidden bg-[var(--card)]"
					>
						<div className="relative aspect-video w-full overflow-hidden bg-[var(--muted)]">
							<Skeleton className="h-full w-full rounded-none bg-[var(--skeleton)]" />
							<Skeleton className="absolute right-2 bottom-2 h-[22px] w-20 rounded-[2px] bg-[var(--background)]/75" />
						</div>
						<div className="flex flex-1 flex-col gap-2 p-3.5">
							<Skeleton className="h-[20px] w-3/4 rounded-[3px] bg-[var(--skeleton)]" />
							<div className="space-y-1.5">
								<Skeleton className="h-3.5 w-full rounded-[3px] bg-[var(--skeleton)]" />
								<Skeleton className="h-3.5 w-1/2 rounded-[3px] bg-[var(--skeleton)]" />
							</div>
						</div>
					</div>
				))}
			</div>
		</div>
	);
}
