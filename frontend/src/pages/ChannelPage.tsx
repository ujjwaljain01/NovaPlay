import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
	ChatTextIcon,
	PlaylistIcon,
	UserCircleIcon,
	VideoCameraIcon,
} from '@/components/icons';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingTransition } from '@/components/common/LoadingTransition';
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
import { usePlaylists } from '@/features/playlist/hooks/usePlaylists';
import { useToggleSubscription } from '@/features/subscriptions/hooks/useToggleSubscription';
import { TweetCard } from '@/features/tweets/components/TweetCard';
import { useUserTweets } from '@/features/tweets/hooks/useUserTweets';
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
							icon={<UserCircleIcon size={44} />}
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
								<ChannelPlaylistsPanel userId={profile._id} />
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

function ChannelPlaylistsPanel({ userId }: { userId: string }) {
	const { data: playlists = [], isLoading, isError } = usePlaylists(userId);

	return (
		<LoadingTransition
			isLoading={isLoading}
			size="md"
			placement="section"
			ariaLabel="Loading playlists"
		>
			{isError ? (
				<EmptyState
					icon={<PlaylistIcon size={40} />}
					title="Unable to load playlists"
					description="Sign in to view playlists or try again later."
				/>
			) : playlists.length === 0 ? (
				<EmptyState
					icon={<PlaylistIcon size={40} />}
					title="No playlists yet"
					description="This channel hasn't created any playlists."
				/>
			) : (
				<div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
					{playlists.map((playlist) => (
						<PlaylistCard
							key={playlist._id}
							_id={playlist._id}
							name={playlist.name}
							description={playlist.description}
							totalVideos={playlist.totalVideos}
							firstVideoThumbnail={playlist.firstVideoThumbnail}
						/>
					))}
				</div>
			)}
		</LoadingTransition>
	);
}
