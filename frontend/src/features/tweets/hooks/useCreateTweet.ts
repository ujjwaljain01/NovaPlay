import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { studioQueryKeys } from '@/features/studio/queries/studio.query-keys';
import { createTweet } from '../api/tweet.api';
import { tweetQueryKeys } from '../queries/tweet.query-keys';

export function useCreateTweet() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (content: string) => createTweet(content),
		onSuccess: () => {
			toast.success('Tweet posted successfully!');
			void queryClient.invalidateQueries({ queryKey: tweetQueryKeys.all });
			void queryClient.invalidateQueries({ queryKey: studioQueryKeys.all });
		},
		onError: (err: unknown) => {
			const maybeAxios = err as {
				response?: { data?: { message?: string } };
				message?: string;
			};
			toast.error(
				maybeAxios?.response?.data?.message ||
					maybeAxios?.message ||
					'Failed to post tweet',
			);
		},
	});
}
