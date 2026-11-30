// src/features/auth/mutations/useLogin.ts

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { loginUser } from '../auth.api';
import { authQueryKeys } from '../auth.query-keys';
import { useAuthStore } from '../auth.store';

export function useLogin() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: loginUser,

		onSuccess: async ({ user }) => {
			const currentUserQueryKey = authQueryKeys.currentUser();

			await queryClient.cancelQueries({
				queryKey: authQueryKeys.currentUser(),
			});
			queryClient.setQueryData(currentUserQueryKey, user);
			useAuthStore.getState().login(user);
		},
	});
}
