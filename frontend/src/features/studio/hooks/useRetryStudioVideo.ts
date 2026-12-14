import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { retryStudioVideo } from '../api/studio.api';
import { studioQueryKeys } from '../queries/studio.query-keys';
import { videoQueryKeys } from '@/features/videos/queries/video.query-keys';

export function useRetryStudioVideo() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (videoId: string) => retryStudioVideo(videoId),
		onSuccess: (_data, videoId) => {
			toast.success('Video transcoding re-queued.');
			void queryClient.invalidateQueries({ queryKey: studioQueryKeys.videos() });
			void queryClient.invalidateQueries({
				queryKey: videoQueryKeys.detail(videoId),
			});
		},
		onError: (error: unknown) => {
			const message =
				(error as { response?: { data?: { message?: string } }; message?: string })
					?.response?.data?.message ||
				(error as { message?: string })?.message ||
				'Failed to retry video transcoding.';
			toast.error(message);
		},
	});
}
