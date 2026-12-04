import { useCallback } from 'react';
import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import { API } from '@/api';
import { studioQueryKeys } from '@/features/studio/queries/studio.query-keys';
import {
	dispatchKeepaliveDelete,
	useUndoableDelete,
} from '@/hooks/useUndoableDelete';
import { deleteTweet } from '../api/tweet.api';
import { tweetQueryKeys } from '../queries/tweet.query-keys';
import type { GetTweetsResponse, Tweet } from '../types/tweet.types';

export function useDeleteTweet() {
	const queryClient = useQueryClient();
	const { scheduleDelete } = useUndoableDelete();

	const mutate = useCallback(
		(tweetId: string, options?: { onSuccess?: () => void }) => {
			if (!tweetId) return;

			let previousLists: Array<[QueryKey, GetTweetsResponse | undefined]> = [];
			let previousUserTweets: Array<
				[QueryKey, Tweet[] | { tweets?: Tweet[] } | undefined]
			> = [];
			let previousDetail: Tweet | undefined;
			const userTweetsFilterKey = [...tweetQueryKeys.all, 'user'] as const;
			const detailKey = tweetQueryKeys.detail(tweetId);

			const scheduled = scheduleDelete({
				key: `tweet:${tweetId}`,
				toastMessage: 'Tweet deleted',
				undoToastMessage: 'Tweet restored',
				errorToastMessage: 'Failed to delete tweet',
				applyOptimistic: () => {
					void queryClient.cancelQueries({ queryKey: tweetQueryKeys.lists() });
					void queryClient.cancelQueries({ queryKey: userTweetsFilterKey });

					previousLists = queryClient.getQueriesData<GetTweetsResponse>({
						queryKey: tweetQueryKeys.lists(),
					});
					previousUserTweets = queryClient.getQueriesData<
						Tweet[] | { tweets?: Tweet[] }
					>({
						queryKey: userTweetsFilterKey,
					});
					previousDetail = queryClient.getQueryData<Tweet>(detailKey);

					queryClient.setQueriesData<GetTweetsResponse>(
						{ queryKey: tweetQueryKeys.lists() },
						(old) => {
							if (!old?.docs) return old;
							return {
								...old,
								docs: old.docs.filter((tweet) => tweet._id !== tweetId),
							};
						},
					);

					queryClient.setQueriesData<Tweet[] | { tweets?: Tweet[] }>(
						{ queryKey: userTweetsFilterKey },
						(old) => {
							if (!old) return old;
							if (Array.isArray(old)) {
								return old.filter((tweet) => tweet._id !== tweetId);
							}
							if (Array.isArray(old.tweets)) {
								return {
									...old,
									tweets: old.tweets.filter((tweet) => tweet._id !== tweetId),
								};
							}
							return old;
						},
					);
				},
				restore: () => {
					for (const [key, data] of previousLists) {
						queryClient.setQueryData(key, data);
					}
					for (const [key, data] of previousUserTweets) {
						queryClient.setQueryData(key, data);
					}
					if (previousDetail !== undefined) {
						queryClient.setQueryData(detailKey, previousDetail);
					}
				},
				commit: () => deleteTweet(tweetId),
				flushOnUnload: () => {
					dispatchKeepaliveDelete(API.tweets.byId(tweetId), 'DELETE');
				},
				invalidate: () => {
					void queryClient.invalidateQueries({ queryKey: tweetQueryKeys.all });
					void queryClient.invalidateQueries({ queryKey: studioQueryKeys.all });
				},
			});

			if (scheduled) {
				options?.onSuccess?.();
			}
		},
		[queryClient, scheduleDelete],
	);

	return {
		mutate,
		isPending: false,
	};
}
