import type { Tweet } from '../../tweets/types/tweet.types.ts';
import type { SearchTweetResult } from '../types/search.schemas.ts';

export function transformSearchTweetToTweet(result: SearchTweetResult): Tweet {
	return {
		_id: result._id,
		content: result.content,
		owner: result.owner,
		hashtags: result.hashtags,
		likesCount: result.likesCount ?? 0,
		commentsCount: result.commentsCount ?? 0,
		isLiked: result.isLiked ?? false,
		createdAt: result.createdAt,
		updatedAt: result.updatedAt,
	};
}
