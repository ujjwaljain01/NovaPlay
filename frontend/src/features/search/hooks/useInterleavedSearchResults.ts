import type { Tweet } from '@/features/tweets/types/tweet.types';
import { transformSearchTweetToTweet } from '../transformers/search-tweet.transformer';
import type {
	SearchDate,
	SearchResult,
	SearchTweetResult,
	SearchType,
	SearchVideoResult,
} from '../types/search.schemas';
import { buildInterleavedSearchLayout } from '../utils/search-interleave';
import { useSearchResults } from './useSearchResults';

export interface UseInterleavedSearchParams {
	q: string;
	tag?: string;
	type: SearchType;
	date: SearchDate;
	page: number;
	limit?: number;
}

export function useInterleavedSearchResults({
	q,
	tag,
	type,
	date,
	page,
	limit = 10,
}: UseInterleavedSearchParams) {
	const isAllMode = type === 'all';

	const videoQuery = useSearchResults(
		{ q, tag, type: 'video', date, page, limit },
		{ enabled: isAllMode },
	);

	const tweetQuery = useSearchResults(
		{ q, tag, type: 'tweets', date, page: 1, limit: 3 },
		{ enabled: isAllMode && page === 1 },
	);

	const scopedQuery = useSearchResults(
		{ q, tag, type, date, page, limit },
		{ enabled: !isAllMode },
	);

	if (isAllMode) {
		const videos = (videoQuery.data?.results ?? []).filter(
			(item): item is SearchVideoResult => item.contentType === 'video',
		);

		const tweets: Tweet[] =
			page === 1
				? (tweetQuery.data?.results ?? [])
						.filter(
							(item): item is SearchTweetResult =>
								item.contentType === 'tweet',
						)
						.map(transformSearchTweetToTweet)
				: [];

		const interleaved = buildInterleavedSearchLayout(videos, tweets);
		const isLoading =
			videoQuery.isLoading || (page === 1 && tweetQuery.isLoading);
		const isFetching =
			videoQuery.isFetching || (page === 1 && tweetQuery.isFetching);
		const isError =
			videoQuery.isError || (page === 1 && tweetQuery.isError);
		const error = videoQuery.error ?? tweetQuery.error;

		const totalResults =
			(videoQuery.data?.totalResults ?? 0) +
			(page === 1 ? (tweetQuery.data?.totalResults ?? 0) : 0);

		const hasAnyResults =
			interleaved.topVideos.length > 0 ||
			interleaved.tweets.length > 0 ||
			interleaved.remainingVideos.length > 0;

		const refetch = async () => {
			const tasks: Array<Promise<unknown>> = [];
			if (videoQuery.isError || !isError) {
				tasks.push(videoQuery.refetch());
			}
			if (page === 1 && (tweetQuery.isError || !isError)) {
				tasks.push(tweetQuery.refetch());
			}
			await Promise.all(tasks);
		};

		return {
			mode: 'all' as const,
			interleaved,
			scopedResults: [] as SearchResult[],
			totalResults,
			hasAnyResults,
			hasNextPage: videoQuery.data?.hasNextPage ?? false,
			isLoading,
			isFetching,
			isError,
			error,
			refetch,
		};
	}

	const scopedResults = scopedQuery.data?.results ?? [];

	return {
		mode: 'scoped' as const,
		interleaved: {
			topVideos: [] as SearchVideoResult[],
			tweets: [] as Tweet[],
			remainingVideos: [] as SearchVideoResult[],
		},
		scopedResults,
		totalResults: scopedQuery.data?.totalResults ?? 0,
		hasAnyResults: scopedResults.length > 0,
		hasNextPage: scopedQuery.data?.hasNextPage ?? false,
		isLoading: scopedQuery.isLoading,
		isFetching: scopedQuery.isFetching,
		isError: scopedQuery.isError,
		error: scopedQuery.error,
		refetch: () => scopedQuery.refetch(),
	};
}
