import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
	ArrowClockwiseIcon,
	ChatTextIcon,
	PlaylistIcon,
	PlusIcon,
	UserCircleIcon,
	VideoCameraIcon,
	WarningCircleIcon,
} from '@/components/icons';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingTransition } from '@/components/common/LoadingTransition';
import { Button, buttonVariants } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuthStore } from '@/features/auth/auth.store';
import {
	useUpdateAvatar,
	useUpdateCoverImage,
} from '@/features/auth/mutations';
import { ChannelHeader } from '@/features/channel/components/ChannelHeader';
import {
	ChannelTabs,
	type ChannelTab,
} from '@/features/channel/components/ChannelTabs';
import { ChannelVideoCard } from '@/features/channel/components/ChannelVideoCard';
import { useChannelProfile } from '@/features/channel/hooks/useChannelProfile';
import { useChannelVideos } from '@/features/channel/hooks/useChannelVideos';
import { PlaylistCard } from '@/features/playlist/components/PlaylistCard';
import { PlaylistCreateDialog } from '@/features/playlist/components/PlaylistCreateDialog';
import { useChannelPlaylists } from '@/features/playlist/hooks/useChannelPlaylists';
import { useCreatePlaylist } from '@/features/playlist/hooks/useCreatePlaylist';
import { useToggleSubscription } from '@/features/subscriptions/hooks/useToggleSubscription';
import { TweetCard } from '@/features/tweets/components/TweetCard';
import { useUserTweets } from '@/features/tweets/hooks/useUserTweets';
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
			<div className="mx-auto max-w-[1440px] space-y-6 px-6 py-6 xl:px-8">
				<LoadingTransition
					isLoading={profileLoading}
					size="lg"
					placement="page"
					ariaLabel="Loading channel"
				>
					{profileError || !profile ? (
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
			</div>
		</ErrorBoundary>
	);
}

function ChannelVideosPanel({ username }: { username: string }) {
	const { data, isLoading, isError } = useChannelVideos(username);
	const videos = data?.docs ?? [];

	return (
		<LoadingTransition
			isLoading={isLoading}
			size="md"
			placement="section"
			ariaLabel="Loading videos"
		>
			{isError ? (
				<EmptyState
					icon={<VideoCameraIcon size={40} />}
					title="Unable to load videos"
					description="Please try again in a moment."
				/>
			) : videos.length === 0 ? (
				<EmptyState
					icon={<VideoCameraIcon size={40} />}
					title="No videos uploaded"
					description="This channel hasn't published any videos yet."
				/>
			) : (
				<div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
					{videos.map((video) => (
						<ChannelVideoCard key={video._id} video={video} />
					))}
				</div>
			)}
		</LoadingTransition>
	);
}

function ChannelTweetsPanel({ userId }: { userId: string }) {
	const { data: tweets = [], isLoading, isError } = useUserTweets(userId, true);

	return (
		<LoadingTransition
			isLoading={isLoading}
			size="md"
			placement="section"
			ariaLabel="Loading tweets"
		>
			{isError ? (
				<EmptyState
					icon={<ChatTextIcon size={40} />}
					title="Unable to load tweets"
					description="Sign in to view channel tweets or try again later."
				/>
			) : tweets.length === 0 ? (
				<EmptyState
					icon={<ChatTextIcon size={40} />}
					title="No tweets yet"
					description="This channel hasn't posted any tweets."
				/>
			) : (
				<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
					{tweets.map((tweet) => (
						<TweetCard key={tweet._id} tweet={tweet} />
					))}
				</div>
			)}
		</LoadingTransition>
	);
}

const PLAYLIST_SKELETON_COUNT = 6;
const PLAYLIST_PANEL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

function ChannelPlaylistsSkeleton() {
	return (
		<div
			role="status"
			aria-busy="true"
			aria-label="Loading playlists"
		>
			<span className="sr-only">Loading playlists</span>
			<div
				aria-hidden="true"
				className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
			>
				{Array.from({ length: PLAYLIST_SKELETON_COUNT }).map((_, index) => (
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

function ChannelPlaylistsErrorState({
	isRetrying,
	onRetry,
}: {
	isRetrying: boolean;
	onRetry: () => void;
}) {
	const shouldReduceMotion = useReducedMotion();

	return (
		<div role="alert">
			<EmptyState
				icon={
					<WarningCircleIcon
						size={40}
						aria-hidden="true"
						className="text-[var(--destructive)]"
					/>
				}
				title="Couldn't load playlists"
				description="Playlists couldn't be loaded right now. Check your connection and try again."
				action={
					<Button
						type="button"
						variant="default"
						size="default"
						onClick={onRetry}
						disabled={isRetrying}
						aria-busy={isRetrying}
						className="min-h-11 gap-2 rounded-[3px] px-5 sm:min-h-9"
					>
						<ArrowClockwiseIcon
							size={16}
							aria-hidden="true"
							className={cn(isRetrying && !shouldReduceMotion && 'animate-spin')}
						/>
						<span>{isRetrying ? 'Retrying...' : 'Try again'}</span>
					</Button>
				}
			/>
		</div>
	);
}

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
		<ChannelPlaylistsErrorState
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
		<div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
			{playlists.map((playlist) => (
				<PlaylistCard
					key={playlist._id}
					_id={playlist._id}
					name={playlist.name}
					description={playlist.description}
					totalVideos={playlist.videoCount}
					firstVideoThumbnail={playlist.thumbnail}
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
				loader={<ChannelPlaylistsSkeleton />}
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
