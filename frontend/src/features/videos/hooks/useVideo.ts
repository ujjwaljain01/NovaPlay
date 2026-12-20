import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { getVideo, retryVideoTranscode } from '../api/video.api';
import { videoQueryKeys } from '../queries/video.query-keys';
import { studioQueryKeys } from '@/features/studio/queries/studio.query-keys';

const PROCESSING_POLL_INTERVAL_MS = 5000;

export function useVideo(videoId: string) {
	return useQuery({
		queryKey: videoQueryKeys.detail(videoId),
		queryFn: () => getVideo(videoId),
		enabled: !!videoId,
		staleTime: 1000 * 60 * 5,
		refetchInterval: (query) => {
			const status = query.state.data?.status;
			return status === 'QUEUED' || status === 'PROCESSING'
				? PROCESSING_POLL_INTERVAL_MS
				: false;
		},
	});
}

export function useRetryVideoTranscode(videoId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: () => retryVideoTranscode(videoId),
		onSuccess: () => {
			toast.success('Video transcoding re-queued.');
			void queryClient.invalidateQueries({
				queryKey: videoQueryKeys.detail(videoId),
			});
			void queryClient.invalidateQueries({ queryKey: studioQueryKeys.videos() });
		},
		onError: (error: unknown) => {
			const message =
				(error as { response?: { data?: { message?: string } }; message?: string })
					?.response?.data?.message ||
				(error as { message?: string })?.message ||
				'Failed to retry video processing.';
			toast.error(message);
		},
	});
}
