import { useMutation } from '@tanstack/react-query';
import { toggleTweetLike } from '../api/tweet.api';

export function useToggleTweetLike() {
	return useMutation({
		mutationFn: (tweetId: string) => toggleTweetLike(tweetId),
	});
}
