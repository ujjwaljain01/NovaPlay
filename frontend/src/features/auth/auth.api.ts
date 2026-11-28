// src/features/auth/auth.api.ts

import { API, apiClient, uploadMediaFileToR2 } from '@/api';
import type { R2UploadType } from '@/lib/r2-upload';

import type {
	ApiResponse,
	AuthUser,
	LoginCredentials,
	RegisterCredentials,
} from './auth.types';

// Resilient upload to Cloudflare R2 with presigned PUT retry + backend proxy fallback
export async function uploadFileToR2(file: File, uploadType: R2UploadType) {
	return uploadMediaFileToR2({ file, uploadType });
}

export async function loginUser(payload: LoginCredentials) {
	const { data } = await apiClient.post<
		ApiResponse<{
			user: AuthUser;
		}>
	>(API.auth.login, payload);

	return data.data;
}

export async function registerUser(payload: RegisterCredentials) {
	const requestPayload = {
		fullName: payload.fullName,
		username: payload.username,
		email: payload.email,
		password: payload.password,
	};

	const { data } = await apiClient.post<ApiResponse<AuthUser>>(
		API.auth.register,
		requestPayload,
	);

	return data.data;
}

export async function logoutUser() {
	await apiClient.post('/users/logout');
}

export async function refreshAccessToken() {
	await apiClient.post('/users/refresh-token');
}

export async function getCurrentUser() {
	const { data } = await apiClient.get<ApiResponse<AuthUser>>(
		'/users/current-user',
	);

	return data.data;
}

export interface UpdateAccountPayload {
	fullName: string;
	email: string;
}

export async function updateAccount(payload: UpdateAccountPayload) {
	const { data } = await apiClient.patch<ApiResponse<AuthUser>>(
		'/users/update-account',
		payload,
	);

	return data.data;
}

export async function updateUserAvatar(file: File) {
	const { publicUrl, publicId } = await uploadFileToR2(file, 'avatar');
	const { data } = await apiClient.patch<ApiResponse<AuthUser>>(
		API.users.updateAvatar,
		{
			avatar: publicUrl,
			avatarPublicId: publicId,
		},
	);

	return data.data;
}

export async function updateUserCoverImage(file: File) {
	const { publicUrl, publicId } = await uploadFileToR2(file, 'coverImage');
	const { data } = await apiClient.patch<ApiResponse<AuthUser>>(
		API.users.updateCoverImage,
		{
			coverImage: publicUrl,
			coverImagePublicId: publicId,
		},
	);

	return data.data;
}
