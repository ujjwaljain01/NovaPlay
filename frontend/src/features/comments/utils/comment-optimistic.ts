import type {
	EnrichedComment,
	EnrichedCommentOwner,
	EnrichedCommentsResponse,
} from '../types/comment.schemas';

export const OPTIMISTIC_COMMENT_PREFIX = 'temp-comment-';

export function isOptimisticCommentId(id: string): boolean {
	return id.startsWith(OPTIMISTIC_COMMENT_PREFIX);
}

export interface CreateOptimisticCommentInput {
	content: string;
	owner: EnrichedCommentOwner;
	now?: () => string;
	idSuffix?: string;
}

export function createOptimisticComment({
	content,
	owner,
	now = () => new Date().toISOString(),
	idSuffix = Math.random().toString(36).slice(2, 7),
}: CreateOptimisticCommentInput): EnrichedComment {
	const timestamp = now();
	return {
		_id: `${OPTIMISTIC_COMMENT_PREFIX}${Date.now()}-${idSuffix}`,
		content,
		parentCommentId: null,
		createdAt: timestamp,
		updatedAt: timestamp,
		replyCount: 0,
		repliesCount: 0,
		likeCount: 0,
		isLiked: false,
		isEdited: false,
		isPending: true,
		owner,
	};
}

export function prependOptimisticComment(
	cache: EnrichedCommentsResponse | undefined,
	optimisticComment: EnrichedComment,
): EnrichedCommentsResponse {
	if (!cache) {
		return {
			comments: [optimisticComment],
			nextCursor: null,
			hasNextPage: false,
		};
	}

	return {
		...cache,
		comments: [optimisticComment, ...cache.comments],
	};
}

export function reconcileOptimisticComment(
	cache: EnrichedCommentsResponse | undefined,
	tempId: string,
	serverComment: EnrichedComment,
): EnrichedCommentsResponse | undefined {
	if (!cache) {
		return {
			comments: [serverComment],
			nextCursor: null,
			hasNextPage: false,
		};
	}

	let replaced = false;
	const deduped = cache.comments
		.filter((item) => item._id !== serverComment._id || item._id === tempId)
		.map((item) => {
			if (item._id !== tempId) return item;
			replaced = true;
			return { ...serverComment, isPending: false };
		});

	return {
		...cache,
		comments: replaced
			? deduped
			: [{ ...serverComment, isPending: false }, ...deduped],
	};
}

export function removeOptimisticComment(
	cache: EnrichedCommentsResponse | undefined,
	tempId: string,
): EnrichedCommentsResponse | undefined {
	if (!cache) return cache;
	return {
		...cache,
		comments: cache.comments.filter((item) => item._id !== tempId),
	};
}
