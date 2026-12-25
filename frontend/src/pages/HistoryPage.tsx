import { ClockCounterClockwiseIcon } from '@/components/icons';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingTransition } from '@/components/common/LoadingTransition';
import { QueryErrorState } from '@/components/common/QueryErrorState';
import { RubberBandGridContainer } from '@/components/motion';
import { CONTENT_GRID_CLASSES } from '@/constants/content-grid';
import { useWatchHistory } from '@/features/history/hooks/useWatchHistory';
import { VideoCard } from '@/features/videos/components/VideoCard';
import { VideoGridSkeleton } from '@/features/videos/components/VideoGridSkeleton';

export default function HistoryPage() {
	const { data: videos = [], isLoading, isError, isFetching, refetch } = useWatchHistory();

	return (
		<ErrorBoundary>
			<RubberBandGridContainer className="mx-auto max-w-[1440px] space-y-6 px-6 py-6 xl:px-8">
				<header className="space-y-1">
					<h1 className="text-[21px] font-semibold tracking-[-0.02em] leading-snug text-[var(--foreground)]">
						Watch History
					</h1>
					<p className="text-sm text-[var(--muted-foreground)]">
						Videos you have watched recently.
					</p>
				</header>

				<LoadingTransition
					isLoading={isLoading}
					size="lg"
					placement="page"
					ariaLabel="Loading watch history"
					loader={<VideoGridSkeleton count={6} ariaLabel="Loading watch history" />}
				>
					{isError ? (
						<QueryErrorState
							icon={<ClockCounterClockwiseIcon size={24} aria-hidden="true" />}
							title="Unable to load watch history"
							description="Please check your connection and try again."
							isRetrying={isFetching}
							onRetry={() => void refetch()}
						/>
					) : videos.length === 0 ? (
						<EmptyState
							icon={<ClockCounterClockwiseIcon size={40} />}
							title="No watch history yet"
							description="Videos you watch will appear here."
						/>
					) : (
						<div className={CONTENT_GRID_CLASSES.VIDEO}>
							{videos.map((video) => (
								<VideoCard
									key={video._id}
									video={{
										_id: video._id,
										title: video.title,
										thumbnailUrl: video.thumbnailUrl ?? null,
										duration: video.duration,
										views: video.views,
										createdAt: video.createdAt,
										owner: {
											_id: video.owner._id ?? '',
											fullName: video.owner.fullName,
											username: video.owner.username,
											avatar: video.owner.avatar,
										},
									}}
								/>
							))}
						</div>
					)}
				</LoadingTransition>
			</RubberBandGridContainer>
		</ErrorBoundary>
	);
}
