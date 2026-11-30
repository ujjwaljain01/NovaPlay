import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { updateUserPreferences } from '@/features/auth/auth.api';
import { authQueryKeys } from '@/features/auth/auth.query-keys';
import { useAuthStore } from '@/features/auth/auth.store';
import type { AuthUser } from '@/features/auth/auth.types';
import { usePlaybackSettingsStore } from '@/store/playback-settings.store';

/**
 * Updates video autoplay preference in persisted client state and syncs
 * with the backend user preferences endpoint when authenticated.
 */
export function useUpdatePlaybackPreferences() {
	const queryClient = useQueryClient();
	const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
	const autoplay = usePlaybackSettingsStore((s) => s.autoplay);
	const setAutoplay = usePlaybackSettingsStore((s) => s.setAutoplay);

	const mutation = useMutation({
		mutationFn: (nextAutoplay: boolean) =>
			updateUserPreferences({ autoplay: nextAutoplay }),
		onMutate: (nextAutoplay: boolean) => {
			const previousAutoplay = usePlaybackSettingsStore.getState().autoplay;
			setAutoplay(nextAutoplay);

			const currentUser = useAuthStore.getState().user;
			if (currentUser) {
				useAuthStore.getState().setUser({
					...currentUser,
					preferences: {
						...currentUser.preferences,
						autoplay: nextAutoplay,
					},
				});
			}

			return { previousAutoplay };
		},
		onSuccess: (preferences) => {
			queryClient.setQueryData<AuthUser>(
				authQueryKeys.currentUser(),
				(prev) => (prev ? { ...prev, preferences } : prev),
			);
		},
		onError: (_err, _nextAutoplay, context) => {
			if (typeof context?.previousAutoplay === 'boolean') {
				setAutoplay(context.previousAutoplay);
				const currentUser = useAuthStore.getState().user;
				if (currentUser) {
					useAuthStore.getState().setUser({
						...currentUser,
						preferences: {
							...currentUser.preferences,
							autoplay: context.previousAutoplay,
						},
					});
				}
			}
			toast.error('Failed to save autoplay preference');
		},
	});

	const setAutoplayPreference = (nextAutoplay: boolean) => {
		if (!isAuthenticated) {
			setAutoplay(nextAutoplay);
			return;
		}
		mutation.mutate(nextAutoplay);
	};

	const toggleAutoplayPreference = () => {
		setAutoplayPreference(!autoplay);
	};

	return {
		autoplay,
		isPending: mutation.isPending,
		setAutoplayPreference,
		toggleAutoplayPreference,
	};
}
