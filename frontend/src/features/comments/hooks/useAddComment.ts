import { useCallback, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { toast } from 'sonner';
import { useAuthStore } from '@/features/auth/auth.store';
import {
	adjustTweetCommentsCount,
	invalidateTweetCommentCounts,
} from '@/features/tweets/utils/tweet-cache';
import { assertOnlineForMutation } from '@/hooks/useNetworkStatus';
import { isOfflineMutationError } from '@/lib/network-status';
import { addComment } from '../api/comment.api';
import { commentQueryKeys } from '../queries/comment.query-keys';
import type { EnrichedCommentsResponse } from '../types/comment.schemas';
import {
	createOptimisticComment,
	prependOptimisticComment,
	reconcileOptimisticComment,
	removeOptimisticComment,
} from '../utils/comment-optimistic';

interface AddCommentContext {
	previousComments?: EnrichedCommentsResponse;
	tempId?: string;
	adjustedTweetCount: boolean;
}

export function useAddComment(targetId: string) {
	const queryClient = useQueryClient();
	const isSubmittingRef = useRef(false);

	const mutation = useMutation({
		mutationFn: async (content: string) => {
			const trimmed = content.trim();
			if (!targetId) {
				throw new Error('Missing comment target');
			}
			if (!trimmed) {
				throw new Error('Please enter a comment before submitting.');
			}
			const { isAuthenticated, user } = useAuthStore.getState();
			if (!isAuthenticated || !user) {
				throw new Error('Sign in to add a comment');
			}
			return addComment(targetId, trimmed);
		},
		onMutate: async (content): Promise<AddCommentContext> => {
			assertOnlineForMutation();

			const { isAuthenticated, user } = useAuthStore.getState();
			const trimmed = content.trim();
			if (!targetId || !trimmed || !isAuthenticated || !user) {
				return { adjustedTweetCount: false };
			}

			const queryKey = commentQueryKeys.byTarget(targetId);
			await queryClient.cancelQueries({ queryKey });

			const previousComments =
				queryClient.getQueryData<EnrichedCommentsResponse>(queryKey);

			const optimisticComment = createOptimisticComment({
				content: trimmed,
				owner: {
					_id: user._id,
					username: user.username,
					fullName: user.fullName ?? user.username,
					avatar: user.avatar ?? '',
				},
			});

			queryClient.setQueryData<EnrichedCommentsResponse>(queryKey, (old) =>
				prependOptimisticComment(old, optimisticComment),
			);

			adjustTweetCommentsCount(queryClient, targetId, 1);

			return {
				previousComments,
				tempId: optimisticComment._id,
				adjustedTweetCount: true,
			};
		},
		onSuccess: (serverComment, _content, context) => {
			toast.success('Comment added');
			if (context?.tempId) {
				queryClient.setQueryData<EnrichedCommentsResponse>(
					commentQueryKeys.byTarget(targetId),
					(old) =>
						reconcileOptimisticComment(old, context.tempId!, serverComment),
				);
			}
		},
		onError: (err: AxiosError<{ message?: string }> | Error, _content, context) => {
			if (context) {
				if (context.previousComments !== undefined) {
					queryClient.setQueryData(
						commentQueryKeys.byTarget(targetId),
						context.previousComments,
					);
				} else if (context.tempId) {
					queryClient.setQueryData<EnrichedCommentsResponse>(
						commentQueryKeys.byTarget(targetId),
						(old) => removeOptimisticComment(old, context.tempId!),
					);
				}

				if (context.adjustedTweetCount) {
					adjustTweetCommentsCount(queryClient, targetId, -1);
				}
			}

			if (isOfflineMutationError(err)) {
				return;
			}

			const axiosMessage =
				'response' in err ? err.response?.data?.message : undefined;
			toast.error(axiosMessage || err.message || 'Failed to post comment');
		},
		onSettled: (_data, error) => {
			isSubmittingRef.current = false;
			if (isOfflineMutationError(error)) {
				return;
			}
			void queryClient.invalidateQueries({
				queryKey: commentQueryKeys.byTarget(targetId),
			});
			invalidateTweetCommentCounts(queryClient, targetId);
		},
	});

	const mutate: typeof mutation.mutate = useCallback(
		(variables, options) => {
			const { isAuthenticated } = useAuthStore.getState();
			if (!isAuthenticated) {
				toast.info('Sign in to add a comment');
				return;
			}
			if (!targetId || !variables.trim() || isSubmittingRef.current || mutation.isPending) {
				return;
			}
			isSubmittingRef.current = true;
			mutation.mutate(variables, options);
		},
		[mutation, targetId],
	);

	const mutateAsync: typeof mutation.mutateAsync = useCallback(
		async (variables, options) => {
			const { isAuthenticated } = useAuthStore.getState();
			if (!isAuthenticated) {
				toast.info('Sign in to add a comment');
				throw new Error('Sign in to add a comment');
			}
			if (!targetId || !variables.trim() || isSubmittingRef.current || mutation.isPending) {
				throw new Error('Comment submission already in progress');
			}
			isSubmittingRef.current = true;
			return mutation.mutateAsync(variables, options);
		},
		[mutation, targetId],
	);

	return {
		...mutation,
		mutate,
		mutateAsync,
	};
}
