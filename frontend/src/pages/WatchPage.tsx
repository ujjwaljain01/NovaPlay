import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

import {
	useVideo,
	useVideoLike,
	useVideoWatchTracker,
	useRecommendedVideos,
	VideoPlayer,
	VideoInfoBar,
	CreatorDescriptionSection,
	RecommendationsSidebar,
} from '@/features/videos';
import { SaveToPlaylistModal } from '@/features/playlist/components/SaveToPlaylistModal';
import { useToggleSubscription } from '@/features/subscriptions/hooks/useToggleSubscription';
import { CommentSection } from '@/features/comments/components/CommentSection';
import { useAuthStore } from '@/features/auth/auth.store';
import { usePlaybackSettingsStore } from '@/store/playback-settings.store';
import { LoadingTransition } from '@/components/common/LoadingTransition';
import { QueryErrorState } from '@/components/common/QueryErrorState';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { WatchPageSkeleton } from '@/features/videos/components/watch/WatchPageSkeleton';

export default function WatchPage() {
	const { videoId } = useParams<{ videoId: string }>();
	const navigate = useNavigate();
	const { user, isAuthenticated } = useAuthStore();
	const autoplay = usePlaybackSettingsStore((s) => s.autoplay);
	const [saveModalOpen, setSaveModalOpen] = useState(false);

	const { data: video, isLoading, isError, isFetching, refetch } = useVideo(videoId ?? '');
	const { nextVideo } = useRecommendedVideos(videoId ?? '');
	const likeMutation = useVideoLike(video?._id ?? '');
	const toggleSubscriptionMutation = useToggleSubscription();
	const playbackHandlers = useVideoWatchTracker({
		videoId: video?._id ?? '',
		isAuthenticated,
	});

	const autoplayRef = useRef(autoplay);
	const nextVideoRef = useRef(nextVideo);
	const onEndedTrackerRef = useRef(playbackHandlers.onEnded);

	useEffect(() => {
		autoplayRef.current = autoplay;
	}, [autoplay]);

	useEffect(() => {
		nextVideoRef.current = nextVideo;
	}, [nextVideo]);

	useEffect(() => {
		onEndedTrackerRef.current = playbackHandlers.onEnded;
	}, [playbackHandlers.onEnded]);

	const handleVideoEnded = useCallback(() => {
		onEndedTrackerRef.current();
		const targetNext = nextVideoRef.current;
		if (autoplayRef.current && targetNext?._id) {
			if (document.fullscreenElement) {
				void document.exitFullscreen().catch(() => {});
			}
			navigate(`/watch/${targetNext._id}`);
		}
	}, [navigate]);

	useEffect(() => {
		window.scrollTo({ top: 0, behavior: 'smooth' });
	}, [videoId]);

	const ownerObj =
		typeof video?.owner === 'object' && video.owner !== null
			? video.owner
			: null;
	const isOwnChannel = Boolean(
		user?._id && ownerObj?._id && user._id === ownerObj._id,
	);

	const handleToggleLike = () => {
		if (!isAuthenticated) {
			toast.info('Sign in to like this video');
			return;
		}
		likeMutation.mutate();
	};

	const handleSubscribe = () => {
		if (!isAuthenticated) {
			toast.info('Sign in to subscribe');
			navigate('/login');
			return;
		}
		if (!ownerObj?._id || isOwnChannel) return;
		toggleSubscriptionMutation.mutate({
			channelId: ownerObj._id,
			username: ownerObj.username,
			videoId: video?._id ?? '',
		});
	};

	return (
		<LoadingTransition
			isLoading={isLoading}
			size="lg"
			placement="page"
			ariaLabel="Loading video"
			loader={<WatchPageSkeleton />}
		>
			{isError ? (
				<div className="mx-auto max-w-xl py-20">
					<QueryErrorState
						title="Unable to load video"
						description="Something went wrong while fetching this video. Please try again."
						isRetrying={isFetching}
						onRetry={() => void refetch()}
						secondaryAction={
							<Link to="/">
								<Button variant="outline" className="min-h-11 rounded-[3px] sm:min-h-9">
									Back to Home
								</Button>
							</Link>
						}
					/>
				</div>
			) : !video ? (
				<div className="flex flex-col items-center justify-center py-32 text-center">
					<h2 className="text-[21px] font-semibold tracking-[-0.02em] leading-snug text-foreground">Video not found</h2>
					<p className="mt-2 text-sm text-muted-foreground">
						This video may have been removed or the link is broken.
					</p>
					<div className="mt-4 flex items-center gap-3">
						<Button
							variant="secondary"
							onClick={() => void refetch()}
							disabled={isFetching}
							aria-busy={isFetching}
							className="rounded-[3px]"
						>
							{isFetching ? 'Retrying...' : 'Retry'}
						</Button>
						<Link to="/">
							<Button variant="outline" className="rounded-[3px]">
								Back to Home
							</Button>
						</Link>
					</div>
				</div>
			) : (
				<div className="mx-auto max-w-[1440px] px-6 py-6 xl:px-8">
					<div className="flex flex-col gap-6 xl:flex-row">
						<div className="min-w-0 flex-1 space-y-6">
							<VideoPlayer
								key={video._id}
								src={video.videoFile}
								title={video.title}
								poster={video.thumbnail}
								autoPlay={autoplay}
								onPlay={playbackHandlers.onPlay}
								onPlaying={playbackHandlers.onPlaying}
								onPause={playbackHandlers.onPause}
								onWaiting={playbackHandlers.onWaiting}
								onSeeking={playbackHandlers.onSeeking}
								onSeeked={playbackHandlers.onSeeked}
								onEnded={handleVideoEnded}
							/>

							<VideoInfoBar
								videoId={video._id}
								title={video.title}
								views={video.views}
								createdAt={video.createdAt}
								likeCount={video.likeCount}
								isLiked={video.isLiked}
								isAuthenticated={isAuthenticated}
								isLikePending={likeMutation.isPending}
								onToggleLike={handleToggleLike}
								onOpenSaveModal={() => setSaveModalOpen(true)}
							/>

							<CreatorDescriptionSection
								owner={ownerObj}
								views={video.views}
								createdAt={video.createdAt}
								description={video.description}
								isSubscribed={video.isSubscribed}
								isOwnChannel={isOwnChannel}
								isSubscribing={toggleSubscriptionMutation.isPending}
								onSubscribe={handleSubscribe}
							/>

							<Separator className="bg-border/50" />

							<CommentSection targetId={video._id} />
						</div>

						<aside className="w-full shrink-0 xl:w-[440px]">
							<RecommendationsSidebar currentVideoId={video._id} />
						</aside>
					</div>

					{isAuthenticated && user?._id && (
						<SaveToPlaylistModal
							open={saveModalOpen}
							onOpenChange={setSaveModalOpen}
							videoId={video._id}
							userId={user._id}
						/>
					)}
				</div>
			)}
		</LoadingTransition>
	);
}
