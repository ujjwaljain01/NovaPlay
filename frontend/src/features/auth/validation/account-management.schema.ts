import { z } from 'zod';

export const accountDetailsSchema = z.object({
	fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.'),
	email: z.string().trim().email('Please enter a valid email address.'),
});

export const changePasswordSchema = z
	.object({
		oldPassword: z.string().min(1, 'Current password is required.'),
		newPassword: z
			.string()
			.min(8, 'New password must be at least 8 characters.'),
		confirmPassword: z.string().min(1, 'Please confirm your new password.'),
	})
	.refine((data) => data.newPassword === data.confirmPassword, {
		message: 'Passwords do not match.',
		path: ['confirmPassword'],
	});

export type AccountDetailsValues = z.infer<typeof accountDetailsSchema>;
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;
