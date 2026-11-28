import { useVideos, transformVideosToCardData } from '@/features/videos';
import { useTweets } from '@/features/tweets';
import { buildHomeFeed } from './home.transformer';
import {
	getTweetFeedFilter,
	type ServerFeedFilterId,
} from '@/data/feed-filters';

export function useHomeFeed(filter: ServerFeedFilterId = 'all') {
	const tweetFilter = getTweetFeedFilter(filter);
	const shouldFetchTweets = tweetFilter !== null;

	const {
		data: videosData,
		isLoading: isVideosLoading,
		isFetching: isVideosFetching,
		isError: isVideosError,
	} = useVideos({
		limit: 12,
		filter,
	});

	const {
		data: tweetsData,
		isLoading: isTweetsLoading,
		isFetching: isTweetsFetching,
		isError: isTweetsError,
	} = useTweets(
		{
			limit: 8,
			filter: tweetFilter ?? 'all',
		},
		shouldFetchTweets,
	);

	const rawVideos = videosData?.docs ?? [];
	const videos = transformVideosToCardData(rawVideos);
	const tweets = shouldFetchTweets ? (tweetsData?.docs ?? []) : [];

	return buildHomeFeed({
		videos,
		tweets,
		isLoading:
			isVideosLoading ||
			isVideosFetching ||
			(shouldFetchTweets && (isTweetsLoading || isTweetsFetching)),
		isError: isVideosError || (shouldFetchTweets && isTweetsError),
	});
}
