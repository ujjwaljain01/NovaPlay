import { isAxiosError } from 'axios';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
	changeCurrentPassword,
	type ChangePasswordPayload,
} from '../auth.api';

export function useChangePassword() {
	return useMutation({
		mutationFn: (payload: ChangePasswordPayload) =>
			changeCurrentPassword(payload),
		onSuccess: () => {
			toast.success('Password updated');
		},
		onError: (error) => {
			const message = isAxiosError<{ message?: string }>(error)
				? error.response?.data?.message
				: error instanceof Error
					? error.message
					: undefined;
			toast.error(message ?? 'Failed to change password');
		},
	});
}
