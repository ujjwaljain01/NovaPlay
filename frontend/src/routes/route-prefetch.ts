import { getChannelProfile, getChannelVideos } from '@/features/channel/api/channel.api';
import { channelQueryKeys } from '@/features/channel/queries/channel.query-keys';
import { getTweetById } from '@/features/tweets/api/tweet.api';
import { tweetQueryKeys } from '@/features/tweets/queries/tweet.query-keys';
import { getVideo } from '@/features/videos/api/video.api';
import { videoQueryKeys } from '@/features/videos/queries/video.query-keys';
import { queryClient } from '@/providers/QueryProvider';
import {
	createRoutePrefetcher,
	type RouteToInput,
} from './route-prefetch-core';

export const routeLoaders = {
	home: () => import('@/pages/HomePage'),
	videos: () => import('@/pages/VideosPage'),
	tweets: () => import('@/pages/TweetsPage'),
	subscriptions: () => import('@/pages/SubscriptionsPage'),
	watch: () => import('@/pages/WatchPage'),
	tweetWatch: () => import('@/pages/TweetWatchPage'),
	channel: () => import('@/pages/ChannelPage'),
	search: () => import('@/pages/SearchPage'),
	explore: () => import('@/pages/ExplorePage'),
	settings: () => import('@/pages/SettingsPage'),
	help: () => import('@/pages/HelpPage'),
	handleChannel: () => import('@/pages/HandleChannelPage'),
	create: () => import('@/pages/CreatePage'),
	history: () => import('@/pages/HistoryPage'),
	playlists: () => import('@/pages/PlaylistsPage'),
	watchLater: () => import('@/pages/WatchLaterPage'),
	playlistDetail: () => import('@/pages/PlaylistDetailPage'),
	liked: () => import('@/pages/LikedPage'),
	studio: () => import('@/pages/StudioPage'),
	studioVideoEdit: () => import('@/pages/StudioVideoEditPage'),
	manageAccount: () => import('@/pages/ManageAccountPage'),
	login: () => import('@/pages/Auth/Login'),
	register: () => import('@/pages/Auth/Register'),
	notFound: () => import('@/pages/NotFound'),
} as const;

const routePrefetcher = createRoutePrefetcher({
	queryClient,
	loaders: {
		watch: routeLoaders.watch,
		channel: routeLoaders.channel,
		handleChannel: routeLoaders.handleChannel,
		tweetWatch: routeLoaders.tweetWatch,
	},
	queries: {
		videoDetailKey: videoQueryKeys.detail,
		getVideo,
		channelProfileKey: channelQueryKeys.profile,
		getChannelProfile,
		channelVideosKey: (username) => channelQueryKeys.videosList(username, {}),
		getChannelVideos: (username) => getChannelVideos(username),
		tweetDetailKey: tweetQueryKeys.detail,
		getTweetById,
	},
});

export function prefetchRouteTarget(to: RouteToInput): Promise<void> {
	return routePrefetcher.prefetchRouteTarget(to);
}
