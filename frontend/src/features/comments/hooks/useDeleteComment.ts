import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { API } from '@/api';
import {
	adjustTweetCommentsCount,
	invalidateTweetCommentCounts,
} from '@/features/tweets/utils/tweet-cache';
import {
	dispatchKeepaliveDelete,
	useUndoableDelete,
} from '@/hooks/useUndoableDelete';
import { deleteComment } from '../api/comment.api';
import { commentQueryKeys } from '../queries/comment.query-keys';
import type {
	EnrichedCommentRepliesResponse,
	EnrichedCommentsResponse,
} from '../types/comment.schemas';

export type DeleteCommentVariables =
	| string
	| { commentId: string; parentCommentId?: string; repliesCount?: number };

export function useDeleteComment(targetId: string) {
	const queryClient = useQueryClient();
	const { scheduleDelete } = useUndoableDelete();

	const mutate = useCallback(
		(
			variables: DeleteCommentVariables,
			options?: { onSuccess?: () => void },
		) => {
			const commentId =
				typeof variables === 'string' ? variables : variables.commentId;
			const parentCommentId =
				typeof variables === 'string' ? undefined : variables.parentCommentId;
			const repliesCount =
				typeof variables === 'string' ? 0 : (variables.repliesCount ?? 0);

			if (!commentId) return;

			let previousReplies: EnrichedCommentRepliesResponse | undefined;
			let previousComments: EnrichedCommentsResponse | undefined;
			const targetKey = commentQueryKeys.byTarget(targetId);
			const repliesKey = parentCommentId
				? commentQueryKeys.replies(parentCommentId)
				: null;

			const scheduled = scheduleDelete({
				key: `comment:${commentId}`,
				toastMessage: parentCommentId ? 'Reply deleted' : 'Comment deleted',
				undoToastMessage: parentCommentId ? 'Reply restored' : 'Comment restored',
				errorToastMessage: 'Failed to delete comment',
				applyOptimistic: () => {
					if (repliesKey) {
						void queryClient.cancelQueries({ queryKey: repliesKey });
						previousReplies =
							queryClient.getQueryData<EnrichedCommentRepliesResponse>(
								repliesKey,
							);
						queryClient.setQueryData<EnrichedCommentRepliesResponse>(
							repliesKey,
							(old) => {
								if (!old) return old;
								return {
									...old,
									replies: old.replies.filter(
										(reply) => reply._id !== commentId,
									),
								};
							},
						);
					}

					if (targetId) {
						void queryClient.cancelQueries({ queryKey: targetKey });
						previousComments =
							queryClient.getQueryData<EnrichedCommentsResponse>(targetKey);

						if (parentCommentId) {
							queryClient.setQueryData<EnrichedCommentsResponse>(
								targetKey,
								(old) => {
									if (!old) return old;
									return {
										...old,
										comments: old.comments.map((comment) => {
											if (comment._id !== parentCommentId) return comment;
											const prevCount =
												comment.repliesCount ?? comment.replyCount ?? 0;
											const nextCount = Math.max(0, prevCount - 1);
											return {
												...comment,
												replyCount: nextCount,
												repliesCount: nextCount,
											};
										}),
									};
								},
							);
							adjustTweetCommentsCount(queryClient, targetId, -1);
						} else {
							queryClient.setQueryData<EnrichedCommentsResponse>(
								targetKey,
								(old) => {
									if (!old) return old;
									return {
										...old,
										comments: old.comments.filter(
											(comment) => comment._id !== commentId,
										),
									};
								},
							);
							adjustTweetCommentsCount(
								queryClient,
								targetId,
								-(1 + repliesCount),
							);
						}
					}
				},
				restore: () => {
					if (repliesKey && previousReplies !== undefined) {
						queryClient.setQueryData(repliesKey, previousReplies);
					}
					if (targetId && previousComments !== undefined) {
						queryClient.setQueryData(targetKey, previousComments);
					}
					if (targetId) {
						adjustTweetCommentsCount(
							queryClient,
							targetId,
							parentCommentId ? 1 : 1 + repliesCount,
						);
					}
				},
				commit: () => deleteComment(commentId),
				flushOnUnload: () => {
					dispatchKeepaliveDelete(API.comments.byId(commentId), 'DELETE');
				},
				invalidate: () => {
					if (repliesKey) {
						void queryClient.invalidateQueries({ queryKey: repliesKey });
					}
					if (targetId) {
						void queryClient.invalidateQueries({ queryKey: targetKey });
						invalidateTweetCommentCounts(queryClient, targetId);
					}
					if (!parentCommentId) {
						void queryClient.invalidateQueries({
							queryKey: commentQueryKeys.replies(commentId),
						});
					}
				},
			});

			if (scheduled) {
				options?.onSuccess?.();
			}
		},
		[queryClient, scheduleDelete, targetId],
	);

	return {
		mutate,
		isPending: false,
	};
}
