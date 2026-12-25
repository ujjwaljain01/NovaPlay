import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FeatherIcon, VideoCameraIcon } from '@/components/icons';
import { ConfirmDeleteModal } from '@/components/common/ConfirmDeleteModal';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/features/auth/auth.store';
import { StudioAnalyticsSection } from '@/features/studio/components/StudioAnalyticsSection';
import { StudioStatsGrid } from '@/features/studio/components/StudioStatsGrid';
import { StudioTweetsManager } from '@/features/studio/components/StudioTweetsManager';
import { StudioVideosTable } from '@/features/studio/components/StudioVideosTable';
import { useDeleteStudioVideo } from '@/features/studio/hooks/useDeleteStudioVideo';
import { useMyVideos } from '@/features/studio/hooks/useMyVideos';
import { useRetryStudioVideo } from '@/features/studio/hooks/useRetryStudioVideo';
import { useStudioStats } from '@/features/studio/hooks/useStudioStats';
import type { StudioVideo } from '@/features/studio/types/studio.schemas';
import { cn } from '@/lib/utils';
import { ROUTES } from '@/routes/route-paths';

type StudioTab = 'videos' | 'tweets';

export default function StudioPage() {
	const navigate = useNavigate();
	const [searchParams] = useSearchParams();
	const userId = useAuthStore((s) => s.user?._id ?? '');

	const activeTab: StudioTab = searchParams.get('tab') === 'tweets' ? 'tweets' : 'videos';

	const {
		data: stats,
		isLoading: statsLoading,
		isError: statsError,
		isFetching: statsFetching,
		refetch: refetchStats,
	} = useStudioStats();
	const {
		data: videos = [],
		isLoading: videosLoading,
		isError: videosError,
		isFetching: videosFetching,
		refetch: refetchVideos,
	} = useMyVideos();

	const deleteVideoMutation = useDeleteStudioVideo();
	const retryVideoMutation = useRetryStudioVideo();

	const [deletingVideo, setDeletingVideo] = useState<StudioVideo | null>(null);

	const handleTabChange = (tab: StudioTab) => {
		if (tab === 'videos') {
			navigate(ROUTES.STUDIO);
			return;
		}
		navigate(`${ROUTES.STUDIO}?tab=tweets`);
	};

	return (
		<ErrorBoundary>
			<div className="mx-auto max-w-[1440px] space-y-6 px-6 py-6 xl:px-8">
				<header className="space-y-1">
					<h1 className="text-[21px] font-semibold tracking-[-0.02em] leading-snug text-[var(--foreground)]">
						Creator Studio
					</h1>
					<p className="text-sm text-[var(--muted-foreground)]">
						Manage your videos, tweets, visibility, and channel performance.
					</p>
				</header>

				<StudioStatsGrid
					stats={stats}
					isLoading={statsLoading}
					isError={statsError}
					isRetrying={statsFetching}
					onRetry={() => void refetchStats()}
				/>

				<StudioAnalyticsSection
					hasLifetimeViews={(stats?.totalViews ?? 0) > 0}
				/>

				<div className="flex items-center gap-2 border-b border-[var(--border)] pb-3">
					<Button
						type="button"
						variant={activeTab === 'videos' ? 'default' : 'ghost'}
						size="sm"
						onClick={() => handleTabChange('videos')}
						className={cn('gap-2 rounded-[3px]')}
					>
						<VideoCameraIcon size={16} />
						<span>Videos</span>
					</Button>
					<Button
						type="button"
						variant={activeTab === 'tweets' ? 'default' : 'ghost'}
						size="sm"
						onClick={() => handleTabChange('tweets')}
						className={cn('gap-2 rounded-[3px]')}
					>
						<FeatherIcon size={16} />
						<span>Tweets</span>
					</Button>
				</div>

				{activeTab === 'videos' ? (
					<section className="space-y-4">
						<div className="flex items-center justify-between">
							<h2 className="section-title text-[var(--foreground)]">
								Your Videos
							</h2>
							<span className="text-xs text-[var(--muted-foreground)]">
								{videos.length} {videos.length === 1 ? 'video' : 'videos'}
							</span>
						</div>

						<StudioVideosTable
							videos={videos}
							isLoading={videosLoading}
							isError={videosError}
							isRetrying={videosFetching}
							retryingVideoId={
								retryVideoMutation.isPending
									? (retryVideoMutation.variables ?? null)
									: null
							}
							onRetry={() => void refetchVideos()}
							onRetryTranscode={(video) => retryVideoMutation.mutate(video._id)}
							onEdit={(video) =>
								navigate(
									ROUTES.STUDIO_VIDEO_EDIT.replace(':videoId', video._id),
								)
							}
							onDelete={setDeletingVideo}
						/>
					</section>
				) : (
					<section className="space-y-4">
						<h2 className="section-title text-[var(--foreground)]">
							Manage Tweets
						</h2>
						{userId ? <StudioTweetsManager userId={userId} /> : null}
					</section>
				)}

				<ConfirmDeleteModal
					open={!!deletingVideo}
					onOpenChange={(open) => {
						if (!open) setDeletingVideo(null);
					}}
					title="Delete video"
					description="This video will also be removed from all playlists and watch history."
					itemPreview={deletingVideo?.title}
					permanent
					confirmLabel="Hold to delete video"
					isPending={deleteVideoMutation.isPending}
					onConfirm={() => {
						if (!deletingVideo) return;
						deleteVideoMutation.mutate(deletingVideo._id, {
							onSuccess: () => setDeletingVideo(null),
						});
					}}
				/>
			</div>
		</ErrorBoundary>
	);
}
