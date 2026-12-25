import { ThumbsUpIcon } from '@/components/icons';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingTransition } from '@/components/common/LoadingTransition';
import { QueryErrorState } from '@/components/common/QueryErrorState';
import { RubberBandGridContainer } from '@/components/motion';
import { CONTENT_GRID_CLASSES } from '@/constants/content-grid';
import { useLikedVideos } from '@/features/liked/hooks/useLikedVideos';
import { VideoCard } from '@/features/videos/components/VideoCard';
import { VideoGridSkeleton } from '@/features/videos/components/VideoGridSkeleton';

export default function LikedPage() {
	const { data: videos = [], isLoading, isError, isFetching, refetch } = useLikedVideos();

	return (
		<ErrorBoundary>
			<RubberBandGridContainer className="mx-auto max-w-[1440px] space-y-6 px-6 py-6 xl:px-8">
				<header className="space-y-1">
					<h1 className="text-[21px] font-semibold tracking-[-0.02em] leading-snug text-[var(--foreground)]">
						Liked Videos
					</h1>
					<p className="text-sm text-[var(--muted-foreground)]">
						Videos you have liked across NovaPlay.
					</p>
				</header>

				<LoadingTransition
					isLoading={isLoading}
					size="lg"
					placement="page"
					ariaLabel="Loading liked videos"
					loader={<VideoGridSkeleton count={6} ariaLabel="Loading liked videos" />}
				>
					{isError ? (
						<QueryErrorState
							icon={<ThumbsUpIcon size={24} aria-hidden="true" />}
							title="Unable to load liked videos"
							description="Please check your connection and try again."
							isRetrying={isFetching}
							onRetry={() => void refetch()}
						/>
					) : videos.length === 0 ? (
						<EmptyState
							icon={<ThumbsUpIcon size={40} />}
							title="No liked videos yet"
							description="Like videos while watching to save them here."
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
										views: video.views ?? 0,
										createdAt: video.createdAt ?? new Date().toISOString(),
										owner: {
											_id: video.owner._id,
											fullName: video.owner.fullName ?? video.owner.username,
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
