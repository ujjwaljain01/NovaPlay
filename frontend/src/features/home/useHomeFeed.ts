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
		refetch: refetchVideos,
	} = useVideos({
		limit: 12,
		filter,
	});

	const {
		data: tweetsData,
		isLoading: isTweetsLoading,
		isFetching: isTweetsFetching,
		isError: isTweetsError,
		refetch: refetchTweets,
	} = useTweets(
		{
			limit: 6,
			filter: tweetFilter ?? 'all',
		},
		shouldFetchTweets,
	);

	const rawVideos = videosData?.docs ?? [];
	const videos = transformVideosToCardData(rawVideos);
	const tweets = shouldFetchTweets ? (tweetsData?.docs ?? []) : [];

	const isError = isVideosError || (shouldFetchTweets && isTweetsError);
	const isLoading =
		(!isVideosError && (isVideosLoading || isVideosFetching)) ||
		(shouldFetchTweets && !isTweetsError && (isTweetsLoading || isTweetsFetching));
	const isRefetching =
		(isVideosError && isVideosFetching) ||
		(shouldFetchTweets && isTweetsError && isTweetsFetching);

	const refetch = async () => {
		await Promise.all([
			refetchVideos(),
			...(shouldFetchTweets ? [refetchTweets()] : []),
		]);
	};

	return buildHomeFeed({
		videos,
		tweets,
		isLoading,
		isError,
		isRefetching,
		refetch,
	});
}
