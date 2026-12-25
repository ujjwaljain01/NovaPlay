import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
	ChatTextIcon,
	PlaylistIcon,
	PlusIcon,
	UserCircleIcon,
	VideoCameraIcon,
} from '@/components/icons';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingTransition } from '@/components/common/LoadingTransition';
import { QueryErrorState } from '@/components/common/QueryErrorState';
import { RubberBandGridContainer } from '@/components/motion';
import { Button, buttonVariants } from '@/components/ui/button';
import { CONTENT_GRID_CLASSES } from '@/constants/content-grid';
import { useAuthStore } from '@/features/auth/auth.store';
import {
	useUpdateAvatar,
	useUpdateCoverImage,
} from '@/features/auth/mutations';
import { ChannelHeader } from '@/features/channel/components/ChannelHeader';
import { ChannelPageSkeleton } from '@/features/channel/components/ChannelPageSkeleton';
import {
	ChannelTabs,
	type ChannelTab,
} from '@/features/channel/components/ChannelTabs';
import { ChannelVideoCard } from '@/features/channel/components/ChannelVideoCard';
import { useChannelProfile } from '@/features/channel/hooks/useChannelProfile';
import { useChannelVideos } from '@/features/channel/hooks/useChannelVideos';
import { PlaylistCard } from '@/features/playlist/components/PlaylistCard';
import { PlaylistCreateDialog } from '@/features/playlist/components/PlaylistCreateDialog';
import { PlaylistGridSkeleton } from '@/features/playlist/components/PlaylistGridSkeleton';
import { useChannelPlaylists } from '@/features/playlist/hooks/useChannelPlaylists';
import { useCreatePlaylist } from '@/features/playlist/hooks/useCreatePlaylist';
import { useToggleSubscription } from '@/features/subscriptions/hooks/useToggleSubscription';
import { TweetCard } from '@/features/tweets/components/TweetCard';
import { TweetGridSkeleton } from '@/features/tweets/components/TweetGridSkeleton';
import { useUserTweets } from '@/features/tweets/hooks/useUserTweets';
import { VideoGridSkeleton } from '@/features/videos/components/VideoGridSkeleton';
import { cn } from '@/lib/utils';
import { ROUTES } from '@/routes/route-paths';

export default function ChannelPage() {
	const { username: routeUsername, handle } = useParams<{
		username?: string;
		handle?: string;
	}>();
	const username =
		routeUsername ?? (handle?.startsWith('@') ? handle.slice(1) : '');
	const navigate = useNavigate();
	const { user, isAuthenticated } = useAuthStore();
	const [activeTab, setActiveTab] = useState<ChannelTab>('videos');

	const updateAvatarMutation = useUpdateAvatar();
	const updateCoverMutation = useUpdateCoverImage();

	const {
		data: profile,
		isLoading: profileLoading,
		isError: profileError,
		isFetching: profileFetching,
		refetch: refetchProfile,
	} = useChannelProfile(username);

	const toggleSubscriptionMutation = useToggleSubscription();

	const handleToggleSubscribe = () => {
		if (!isAuthenticated) {
			navigate(ROUTES.LOGIN);
			return;
		}
		if (!profile) return;
		toggleSubscriptionMutation.mutate({
			channelId: profile._id,
			username: profile.username,
		});
	};

	return (
		<ErrorBoundary>
			<RubberBandGridContainer className="mx-auto max-w-[1440px] space-y-6 px-6 py-6 xl:px-8">
				<LoadingTransition
					isLoading={profileLoading}
					size="lg"
					placement="page"
					ariaLabel="Loading channel"
					loader={<ChannelPageSkeleton />}
				>
					{profileError ? (
						<QueryErrorState
							icon={<UserCircleIcon size={24} aria-hidden="true" />}
							title="Unable to load channel"
							description="Something went wrong while loading this channel. Please try again."
							isRetrying={profileFetching}
							onRetry={() => void refetchProfile()}
						/>
					) : !profile ? (
						<EmptyState
							icon={<UserCircleIcon size={40} />}
							title="Channel not found"
							description="The channel you are looking for does not exist or could not be loaded."
						/>
					) : (
						<div className="space-y-6">
							<ChannelHeader
								fullName={
									user?._id === profile._id
										? user.fullName
										: profile.fullName
								}
								username={profile.username}
								avatar={
									user?._id === profile._id
										? user.avatar
										: profile.avatar
								}
								coverImage={
									user?._id === profile._id
										? user.coverImage
										: profile.coverImage
								}
								subscribersCount={profile.subscribersCount}
								subscribedToCount={profile.ChannelsSubscriberToCount}
								isSubscribed={profile.isSubscribed}
								isOwnChannel={user?._id === profile._id}
								isSubscribing={toggleSubscriptionMutation.isPending}
								isUploadingAvatar={updateAvatarMutation.isPending}
								isUploadingCoverImage={updateCoverMutation.isPending}
								onToggleSubscribe={handleToggleSubscribe}
								onUploadAvatar={(file) =>
									updateAvatarMutation.mutate(file)
								}
								onUploadCoverImage={(file) =>
									updateCoverMutation.mutate(file)
								}
							/>

							<ChannelTabs
								activeTab={activeTab}
								onTabChange={setActiveTab}
							/>

							{activeTab === 'videos' ? (
								<ChannelVideosPanel username={profile.username} />
							) : activeTab === 'tweets' ? (
								<ChannelTweetsPanel userId={profile._id} />
							) : (
								<ChannelPlaylistsPanel
									userId={profile._id}
									isOwnChannel={user?._id === profile._id}
									onBrowseVideos={() => setActiveTab('videos')}
								/>
							)}
						</div>
					)}
				</LoadingTransition>
			</RubberBandGridContainer>
		</ErrorBoundary>
	);
}

function ChannelVideosPanel({ username }: { username: string }) {
	const { data, isLoading, isError, isFetching, refetch } = useChannelVideos(username);
	const videos = data?.docs ?? [];

	return (
		<LoadingTransition
			isLoading={isLoading}
			size="md"
			placement="section"
			ariaLabel="Loading videos"
			loader={<VideoGridSkeleton count={6} ariaLabel="Loading videos" />}
		>
			{isError ? (
				<QueryErrorState
					icon={<VideoCameraIcon size={24} aria-hidden="true" />}
					title="Unable to load videos"
					description="Please try again in a moment."
					compact
					isRetrying={isFetching}
					onRetry={() => void refetch()}
				/>
			) : videos.length === 0 ? (
				<EmptyState
					icon={<VideoCameraIcon size={40} />}
					title="No videos uploaded"
					description="This channel hasn't published any videos yet."
				/>
			) : (
				<div className={CONTENT_GRID_CLASSES.VIDEO}>
					{videos.map((video) => (
						<ChannelVideoCard key={video._id} video={video} />
					))}
				</div>
			)}
		</LoadingTransition>
	);
}

function ChannelTweetsPanel({ userId }: { userId: string }) {
	const { data: tweets = [], isLoading, isError, isFetching, refetch } = useUserTweets(userId, true);

	return (
		<LoadingTransition
			isLoading={isLoading}
			size="md"
			placement="section"
			ariaLabel="Loading tweets"
			loader={<TweetGridSkeleton count={4} columns={2} ariaLabel="Loading tweets" />}
		>
			{isError ? (
				<QueryErrorState
					icon={<ChatTextIcon size={24} aria-hidden="true" />}
					title="Unable to load tweets"
					description="Couldn't load channel tweets right now. Please try again."
					compact
					isRetrying={isFetching}
					onRetry={() => void refetch()}
				/>
			) : tweets.length === 0 ? (
				<EmptyState
					icon={<ChatTextIcon size={40} />}
					title="No tweets yet"
					description="This channel hasn't posted any tweets."
				/>
			) : (
				<div className={CONTENT_GRID_CLASSES.CHANNEL_TWEETS}>
					{tweets.map((tweet) => (
						<TweetCard key={tweet._id} tweet={tweet} />
					))}
				</div>
			)}
		</LoadingTransition>
	);
}

const PLAYLIST_PANEL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

function ChannelPlaylistsEmptyState({
	isOwnChannel,
	onCreatePlaylist,
	onBrowseVideos,
}: {
	isOwnChannel: boolean;
	onCreatePlaylist: () => void;
	onBrowseVideos: () => void;
}) {
	if (isOwnChannel) {
		return (
			<EmptyState
				icon={<PlaylistIcon size={40} aria-hidden="true" />}
				title="No playlists yet"
				description="Create a playlist to organize videos on your channel."
				action={
					<div className="flex flex-col items-center justify-center gap-2.5 sm:flex-row">
						<Button
							type="button"
							variant="default"
							size="default"
							onClick={onCreatePlaylist}
							className="min-h-11 w-full gap-2 rounded-[3px] px-4 sm:min-h-9 sm:w-auto"
						>
							<PlusIcon size={16} aria-hidden="true" />
							<span>Create playlist</span>
						</Button>
						<Link
							to={ROUTES.PLAYLISTS}
							className={cn(
								buttonVariants({ variant: 'outline', size: 'default' }),
								'min-h-11 w-full gap-2 rounded-[3px] px-4 sm:min-h-9 sm:w-auto',
							)}
						>
							<span>Manage playlists</span>
						</Link>
					</div>
				}
			/>
		);
	}

	return (
		<EmptyState
			icon={<PlaylistIcon size={40} aria-hidden="true" />}
			title="No public playlists yet"
			description="This channel has no public playlists yet. Check their videos instead."
			action={
				<Button
					type="button"
					variant="outline"
					size="default"
					onClick={onBrowseVideos}
					className="min-h-11 gap-2 rounded-[3px] px-4 sm:min-h-9"
				>
					<VideoCameraIcon size={16} aria-hidden="true" />
					<span>Browse videos</span>
				</Button>
			}
		/>
	);
}

function ChannelPlaylistsPanel({
	userId,
	isOwnChannel,
	onBrowseVideos,
}: {
	userId: string;
	isOwnChannel: boolean;
	onBrowseVideos: () => void;
}) {
	const shouldReduceMotion = useReducedMotion();
	const [createOpen, setCreateOpen] = useState(false);
	const createMutation = useCreatePlaylist();
	const {
		data: playlists = [],
		isLoading,
		isError,
		isFetching,
		refetch,
	} = useChannelPlaylists(userId, isOwnChannel);

	const stateKey = isError
		? 'error'
		: playlists.length === 0
			? 'empty'
			: 'list';

	const panelBody = isError ? (
		<QueryErrorState
			title="Couldn't load playlists"
			description="Playlists couldn't be loaded right now. Check your connection and try again."
			compact
			isRetrying={isFetching}
			onRetry={() => void refetch()}
		/>
	) : playlists.length === 0 ? (
		<ChannelPlaylistsEmptyState
			isOwnChannel={isOwnChannel}
			onCreatePlaylist={() => setCreateOpen(true)}
			onBrowseVideos={onBrowseVideos}
		/>
	) : (
		<div className={CONTENT_GRID_CLASSES.PLAYLIST}>
			{playlists.map((playlist) => (
				<PlaylistCard
					key={playlist._id}
					_id={playlist._id}
					name={playlist.name}
					description={playlist.description}
					totalVideos={playlist.videoCount}
					thumbnailUrl={playlist.thumbnailUrl}
					visibility={isOwnChannel ? playlist.visibility : undefined}
					isSystem={isOwnChannel ? playlist.isSystem : undefined}
				/>
			))}
		</div>
	);

	return (
		<section role="tabpanel" aria-label="Playlists">
			<LoadingTransition
				isLoading={isLoading}
				ariaLabel="Loading playlists"
				loader={<PlaylistGridSkeleton count={6} ariaLabel="Loading playlists" />}
			>
				{shouldReduceMotion ? (
					panelBody
				) : (
					<AnimatePresence mode="wait" initial={false}>
						<motion.div
							key={stateKey}
							initial={{ opacity: 0, y: 4 }}
							animate={{ opacity: 1, y: 0 }}
							exit={{ opacity: 0, y: -4 }}
							transition={{ duration: 0.2, ease: PLAYLIST_PANEL_EASE }}
						>
							{panelBody}
						</motion.div>
					</AnimatePresence>
				)}
			</LoadingTransition>

			{isOwnChannel ? (
				<PlaylistCreateDialog
					open={createOpen}
					onOpenChange={setCreateOpen}
					isPending={createMutation.isPending}
					onSubmit={(values) => {
						createMutation.mutate(values, {
							onSuccess: () => setCreateOpen(false),
						});
					}}
				/>
			) : null}
		</section>
	);
}
