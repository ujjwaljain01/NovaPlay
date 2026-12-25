import { VideoCameraIcon } from '@/components/icons';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { QueryErrorState } from '@/components/common/QueryErrorState';
import { RubberBandGridContainer } from '@/components/motion';
import { VideoGrid } from '@/features/videos/components/VideoGrid';
import { useVideos } from '@/features/videos/hooks/useVideos';
import { transformVideosToCardData } from '@/features/videos/transformers/video-card.transformer';

export default function VideosPage() {
	const { data, isLoading, isError, isFetching, refetch } = useVideos({ limit: 24 });
	const videos = transformVideosToCardData(data?.docs ?? []);

	return (
		<ErrorBoundary>
			<RubberBandGridContainer className="mx-auto max-w-[1440px] space-y-6 px-6 py-6 xl:px-8">
				<header className="space-y-1">
					<h1 className="text-[21px] font-semibold tracking-[-0.02em] leading-snug text-foreground">Videos</h1>
					<p className="text-sm text-muted-foreground">
						Explore the latest published videos across NovaPlay.
					</p>
				</header>

				{isError ? (
					<QueryErrorState
						icon={<VideoCameraIcon size={24} aria-hidden="true" />}
						title="Unable to load videos"
						description="Please try again in a moment."
						isRetrying={isFetching}
						onRetry={() => void refetch()}
					/>
				) : (
					<VideoGrid
						videos={videos}
						isLoading={isLoading}
						skeletonCount={6}
						emptyMessage="No videos found."
					/>
				)}
			</RubberBandGridContainer>
		</ErrorBoundary>
	);
}
