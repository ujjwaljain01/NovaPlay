import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { channelQueryKeys } from '@/features/channel/queries/channel.query-keys';
import { updateUserAvatar, updateUserCoverImage } from '../auth.api';
import { authQueryKeys } from '../auth.query-keys';
import { useAuthStore } from '../auth.store';
import type { AuthUser } from '../auth.types';

function useProfileMediaMutation(
	mutationFn: (file: File) => Promise<AuthUser>,
	successMessage: string,
	errorMessage: string,
) {
	const queryClient = useQueryClient();
	const setUser = useAuthStore((s) => s.setUser);

	return useMutation({
		mutationFn,
		onSuccess: (updatedUser) => {
			setUser(updatedUser);
			toast.success(successMessage);
		},
		onError: (err) => {
			toast.error(err instanceof Error ? err.message : errorMessage);
		},
		onSettled: () => {
			queryClient.invalidateQueries({
				queryKey: authQueryKeys.currentUser(),
			});
			queryClient.invalidateQueries({
				queryKey: channelQueryKeys.profiles(),
			});
		},
	});
}

export function useUpdateAvatar() {
	return useProfileMediaMutation(
		updateUserAvatar,
		'Avatar updated successfully',
		'Failed to update avatar',
	);
}

export function useUpdateCoverImage() {
	return useProfileMediaMutation(
		updateUserCoverImage,
		'Cover image updated successfully',
		'Failed to update cover image',
	);
}
