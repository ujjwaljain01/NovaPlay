import { useQuery } from '@tanstack/react-query';
import { getTweets, type GetTweetsParams } from '../api/tweet.api';
import { tweetQueryKeys } from '../queries/tweet.query-keys';

export function useTweets(params: GetTweetsParams = {}, enabled = true) {
	return useQuery({
		queryKey: tweetQueryKeys.list(params),
		queryFn: () => getTweets(params),
		enabled,
		placeholderData: (previousData) => previousData,
		staleTime: 1000 * 60 * 3,
	});
}
