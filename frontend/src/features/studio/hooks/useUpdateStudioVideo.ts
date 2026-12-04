import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { uploadMediaFileToR2 } from '@/features/videos/api/video.api';
import { videoQueryKeys } from '@/features/videos/queries/video.query-keys';
import { channelQueryKeys } from '@/features/channel/queries/channel.query-keys';
import { assertOnlineForMutation } from '@/hooks/useNetworkStatus';
import { isOfflineMutationError } from '@/lib/network-status';
import {
	updateStudioVideo,
	type UpdateStudioVideoPayload,
} from '../api/studio.api';
import { studioQueryKeys } from '../queries/studio.query-keys';

export interface UpdateStudioVideoInput {
	videoId: string;
	title: string;
	description: string;
	isPublished: boolean;
	thumbnailFile?: File;
}

export function useUpdateStudioVideo() {
	const queryClient = useQueryClient();

	return useMutation({
		onMutate: () => {
			assertOnlineForMutation();
		},
		mutationFn: async ({
			videoId,
			title,
			description,
			isPublished,
			thumbnailFile,
		}: UpdateStudioVideoInput) => {
			const payload: UpdateStudioVideoPayload = {
				title: title.trim(),
				description: description.trim(),
				isPublished,
			};

			if (thumbnailFile) {
				const uploaded = await uploadMediaFileToR2({
					file: thumbnailFile,
					uploadType: 'thumbnail',
				});
				payload.thumbnail = uploaded.publicUrl;
				payload.thumbnailPublicId = uploaded.publicId;
			}

			return updateStudioVideo(videoId, payload);
		},
		onSuccess: (_data, { videoId }) => {
			toast.success('Video updated successfully');
			void queryClient.invalidateQueries({ queryKey: studioQueryKeys.all });
			void queryClient.invalidateQueries({
				queryKey: videoQueryKeys.detail(videoId),
			});
			void queryClient.invalidateQueries({ queryKey: videoQueryKeys.lists() });
			void queryClient.invalidateQueries({ queryKey: channelQueryKeys.all });
		},
		onError: (err: Error) => {
			if (isOfflineMutationError(err)) {
				return;
			}
			toast.error(err.message || 'Failed to update video');
		},
	});
}
