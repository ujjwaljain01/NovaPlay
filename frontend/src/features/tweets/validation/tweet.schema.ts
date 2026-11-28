import { z } from 'zod';
import { TWEET_MAX_LENGTH } from '../../../constants/tweet.ts';

export function getTweetCharacterCount(value: string): number {
	return [...value].length;
}

export const tweetCreateSchema = z.object({
	content: z
		.string()
		.trim()
		.min(1, 'Tweet content is required.')
		.refine(
			(value) => getTweetCharacterCount(value) <= TWEET_MAX_LENGTH,
			`Tweet content cannot exceed ${TWEET_MAX_LENGTH} characters.`,
		),
});

export type TweetCreateFormValues = z.infer<typeof tweetCreateSchema>;
