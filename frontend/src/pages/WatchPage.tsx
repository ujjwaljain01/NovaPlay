import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, Link, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { motion } from 'motion/react';
import { toast } from 'sonner';

import {
	useVideo,
	useRetryVideoTranscode,
	useVideoLike,
	useVideoWatchTracker,
	useRecommendedVideos,
	VideoPlayer,
	VideoInfoBar,
	CreatorDescriptionSection,
	RecommendationsSidebar,
} from '@/features/videos';
import {
	resolveRuntimeHlsFallback,
	resolveWatchAutoPlayOnLoad,
	resolveWatchPlaybackState,
	type WatchPlaybackState,
	type WatchRouteState,
} from '@/features/videos/utils/watch-playback';
import { SaveToPlaylistModal } from '@/features/playlist/components/SaveToPlaylistModal';
import { usePlaylists } from '@/features/playlist/hooks/usePlaylists';
import { useToggleSubscription } from '@/features/subscriptions/hooks/useToggleSubscription';
import { CommentSection } from '@/features/comments/components/CommentSection';
import { useAuthStore } from '@/features/auth/auth.store';
import { usePlaybackSettingsStore } from '@/store/playback-settings.store';
import { LoadingTransition } from '@/components/common/LoadingTransition';
import { DEFAULT_THUMBNAIL_URL } from '@/lib/media-fallback';
import { LogoLoader } from '@/components/common/LogoLoader';
import { QueryErrorState } from '@/components/common/QueryErrorState';
import { ArrowClockwiseIcon, WarningCircleIcon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { WatchPageSkeleton } from '@/features/videos/components/watch/WatchPageSkeleton';
import { useCardExpandTarget } from '@/components/motion';
import { cn } from '@/lib/utils';

export default function WatchPage() {
	const { videoId } = useParams<{ videoId: string }>();
	const location = useLocation();
	const navigationType = useNavigationType();
	const navigate = useNavigate();
	const { user, isAuthenticated } = useAuthStore();
	const upNextAutoplay = usePlaybackSettingsStore((s) => s.autoplay);
	const autoPlayOnLoad = resolveWatchAutoPlayOnLoad({
		navigationType,
		locationState: location.state,
	});
	const [saveModalOpen, setSaveModalOpen] = useState(false);
	const playerStageRef = useRef<HTMLDivElement>(null);
	const skeletonStageRef = useRef<HTMLDivElement>(null);

	const { data: video, isLoading, isError, isFetching, refetch } = useVideo(videoId ?? '');
	const isMaskingLoadedStage = useCardExpandTarget('video', videoId, playerStageRef, Boolean(video));
	const isMaskingSkeletonStage = useCardExpandTarget('video', videoId, skeletonStageRef, isLoading);
	const isMaskingPlayer = video ? isMaskingLoadedStage : isMaskingSkeletonStage;
	const { data: userPlaylists = [] } = usePlaylists(
		isAuthenticated && user?._id ? user._id : '',
	);
	const isVideoSaved = Boolean(
		video?._id &&
			userPlaylists.some((playlist) =>
				(playlist.videos ?? []).includes(video._id),
			),
	);
	const retryTranscodeMutation = useRetryVideoTranscode(video?._id ?? videoId ?? '');
	const { nextVideo } = useRecommendedVideos(videoId ?? '');
	const likeMutation = useVideoLike(video?._id ?? '');
	const toggleSubscriptionMutation = useToggleSubscription();
	const playbackHandlers = useVideoWatchTracker({
		videoId: video?._id ?? '',
		isAuthenticated,
	});

	const upNextAutoplayRef = useRef(upNextAutoplay);
	const nextVideoRef = useRef(nextVideo);
	const onEndedTrackerRef = useRef(playbackHandlers.onEnded);
	const shownProcessingToastForRef = useRef<Set<string>>(new Set());

	useEffect(() => {
		upNextAutoplayRef.current = upNextAutoplay;
	}, [upNextAutoplay]);

	useEffect(() => {
		nextVideoRef.current = nextVideo;
	}, [nextVideo]);

	useEffect(() => {
		onEndedTrackerRef.current = playbackHandlers.onEnded;
	}, [playbackHandlers.onEnded]);

	const [fallbackOverride, setFallbackOverride] = useState<{
		videoId: string;
		state: WatchPlaybackState;
	} | null>(null);

	const basePlaybackState = resolveWatchPlaybackState(video);
	const playbackState =
		video?._id && fallbackOverride?.videoId === video._id
			? fallbackOverride.state
			: basePlaybackState;

	useEffect(() => {
		if (
			video?._id &&
			playbackState.mode === 'progressive-fallback' &&
			playbackState.isProcessing &&
			!shownProcessingToastForRef.current.has(video._id)
		) {
			shownProcessingToastForRef.current.add(video._id);
			toast.info('Processing adaptive HD versions — playing original video now.');
		}
	}, [playbackState.isProcessing, playbackState.mode, video?._id]);

	const currentVideoId = video?._id;
	const handleFatalPlaybackError = useCallback(
		({ reason }: { reason: string }) => {
			if (!currentVideoId) return;
			setFallbackOverride((prev) => {
				const current =
					prev?.videoId === currentVideoId ? prev.state : basePlaybackState;
				const next = resolveRuntimeHlsFallback(current, reason);
				if (
					current.mode === 'hls' &&
					next.mode === 'progressive-fallback'
				) {
					toast.info('Adaptive stream unavailable — switched to fallback video.');
				}
				return { videoId: currentVideoId, state: next };
			});
		},
		[basePlaybackState, currentVideoId],
	);

	const handleVideoEnded = useCallback(() => {
		onEndedTrackerRef.current();
		const targetNext = nextVideoRef.current;
		if (upNextAutoplayRef.current && targetNext?._id) {
			if (document.fullscreenElement) {
				void document.exitFullscreen().catch(() => {});
			}
			navigate(`/watch/${targetNext._id}`, {
				state: { autoplayOnLoad: true } satisfies WatchRouteState,
			});
		}
	}, [navigate]);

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
			loader={<WatchPageSkeleton stageRef={skeletonStageRef} />}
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
							<div
								ref={playerStageRef}
								className={cn(
									'w-full transition-opacity duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]',
									isMaskingLoadedStage ? 'opacity-0' : 'opacity-100',
								)}
							>
							{playbackState.mode === 'failed' ? (
								<div
									role="alert"
									data-testid="watch-failed-stage"
									className="relative flex aspect-video w-full flex-col items-center justify-center gap-4 overflow-hidden rounded-[4px] border border-[var(--destructive)]/40 bg-[var(--card)] p-6 text-center"
								>
									<div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--destructive)]/15 text-[var(--destructive)]">
										<WarningCircleIcon size={24} />
									</div>
									<div className="max-w-md space-y-1.5">
										<h2 className="text-base font-semibold text-[var(--foreground)]">
											{video.status === 'FAILED'
												? 'Video processing failed'
												: 'Playback unavailable'}
										</h2>
										<p className="text-sm text-[var(--muted-foreground)]">
											{playbackState.errorMessage}
										</p>
									</div>
									{video.status === 'FAILED' && isOwnChannel && video.source?.s3Key ? (
										<Button
											type="button"
											variant="outline"
											disabled={retryTranscodeMutation.isPending}
											aria-busy={retryTranscodeMutation.isPending}
											onClick={() => retryTranscodeMutation.mutate()}
											className="min-h-11 gap-2 rounded-[3px] border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] hover:bg-[var(--surface-hover)] sm:min-h-9"
										>
											<ArrowClockwiseIcon size={16} />
											<span>
												{retryTranscodeMutation.isPending
													? 'Re-queuing...'
													: 'Retry Processing'}
											</span>
										</Button>
									) : (
										<Button
											type="button"
											variant="outline"
											onClick={() => {
												setFallbackOverride(null);
												void refetch();
											}}
											className="min-h-11 gap-2 rounded-[3px] border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] hover:bg-[var(--surface-hover)] sm:min-h-9"
										>
											<ArrowClockwiseIcon size={16} />
											<span>Retry Playback</span>
										</Button>
									)}
								</div>
							) : playbackState.mode === 'processing-placeholder' ? (
								<div
									role="status"
									data-testid="watch-processing-placeholder"
									className="relative flex aspect-video w-full flex-col items-center justify-center overflow-hidden rounded-[4px] border border-[var(--border)] bg-[var(--card)]"
								>
									{playbackState.poster ? (
										<img
											src={playbackState.poster}
											alt={video.title}
											onError={(e) => {
												if (e.currentTarget.src !== DEFAULT_THUMBNAIL_URL) {
													e.currentTarget.src = DEFAULT_THUMBNAIL_URL;
												}
											}}
											className="absolute inset-0 h-full w-full object-cover opacity-35"
										/>
									) : null}
									<div className="relative z-10 flex flex-col items-center gap-3 rounded-[4px] border border-[var(--border)] bg-[var(--card)]/95 px-6 py-4 text-center">
										<LogoLoader size="sm" inline />
										<div className="space-y-1">
											<p className="text-sm font-semibold text-[var(--foreground)]">
												Processing video for playback
											</p>
											<p className="tabular-numerics text-xs text-[var(--muted-foreground)]">
												{playbackState.progress > 0
													? `Transcoding adaptive streams (${playbackState.progress}%)`
													: 'Preparing video streams...'}
											</p>
										</div>
									</div>
								</div>
							) : (
								<VideoPlayer
									key={video._id}
									src={playbackState.src}
									title={video.title}
									poster={playbackState.poster}
									autoPlay={autoPlayOnLoad}
									isHls={playbackState.mode === 'hls'}
									availableResolutions={playbackState.availableResolutions}
									onFatalPlaybackError={handleFatalPlaybackError}
									onPlay={playbackHandlers.onPlay}
									onPlaying={playbackHandlers.onPlaying}
									onPause={playbackHandlers.onPause}
									onWaiting={playbackHandlers.onWaiting}
									onSeeking={playbackHandlers.onSeeking}
									onSeeked={playbackHandlers.onSeeked}
									onEnded={handleVideoEnded}
								/>
							)}
							</div>

							<motion.div
								animate={{
									opacity: isMaskingPlayer ? 0 : 1,
									y: isMaskingPlayer ? 10 : 0,
								}}
								transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
								className="space-y-6"
							>
							<VideoInfoBar
								videoId={video._id}
								title={video.title}
								views={video.views}
								createdAt={video.createdAt}
								likeCount={video.likeCount}
								isLiked={video.isLiked}
								isSaved={isVideoSaved}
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
							</motion.div>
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
