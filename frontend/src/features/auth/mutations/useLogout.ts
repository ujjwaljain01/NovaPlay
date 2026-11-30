// src/features/auth/mutations/useLogout.ts

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { logoutUser } from '../auth.api';
import { performSignOutCleanup } from '../auth-session-cleanup';
import { useAuthStore } from '../auth.store';

export function useLogout() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: logoutUser,

		onSettled: async () => {
			await performSignOutCleanup({
				clearAuthStore: () => useAuthStore.getState().logout(),
				queryClient,
			});
		},
	});
}
