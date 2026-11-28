// src/features/auth/validation/register.schema.ts

import { z } from 'zod';

export const registerSchema = z
	.object({
		fullName: z
			.string()
			.trim()
			.min(3, 'Full name must contain at least 3 characters.')
			.max(100),

		username: z
			.string()
			.trim()
			.toLowerCase()
			.min(3, 'Username must contain at least 3 characters.')
			.max(30)
			.regex(
				/^[a-z0-9_]+$/,
				'Username may only contain lowercase letters, numbers and underscores.',
			),

		email: z.string().trim().email('Please enter a valid email address.'),

		password: z
			.string()
			.min(8, 'Password must be at least 8 characters.')
			.max(64, 'Password must be 64 characters or less.')
			.regex(/[a-z]/, 'Password must contain at least one lowercase letter.')
			.regex(/[A-Z]/, 'Password must contain at least one uppercase letter.')
			.regex(/[0-9]/, 'Password must contain at least one number.')
			.regex(
				/[^a-zA-Z0-9]/,
				'Password must contain at least one special character.',
			),

		confirmPassword: z
			.string()
			.min(1, 'Please confirm your password.'),
	})
	.refine((data) => data.password === data.confirmPassword, {
		message: 'Passwords do not match.',
		path: ['confirmPassword'],
	});

export type RegisterFormValues = z.infer<typeof registerSchema>;
