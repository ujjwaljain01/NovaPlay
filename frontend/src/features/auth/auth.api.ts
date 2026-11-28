// src/features/auth/auth.api.ts

import { API, apiClient } from '@/api';

import type {
	ApiResponse,
	AuthUser,
	LoginCredentials,
	RegisterCredentials,
} from './auth.types';

// Direct 2-step upload to Cloudflare R2 via backend presigned URL
export async function uploadFileToR2(
	file: File,
	uploadType: 'avatar' | 'coverImage' | 'video' | 'thumbnail',
) {
	const { data } = await apiClient.post(API.users.getUploadUrl, {
		fileName: file.name,
		fileType: file.type,
		uploadType,
	});

	const { uploadUrl, publicId, publicUrl } = data;

	const uploadResponse = await fetch(uploadUrl, {
		method: 'PUT',
		headers: {
			'Content-Type': file.type,
		},
		body: file,
	});

	if (!uploadResponse.ok) {
		throw new Error(`Failed to upload ${uploadType} to R2`);
	}

	return { publicId, publicUrl };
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
