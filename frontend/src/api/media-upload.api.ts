import { apiClient } from './axios';
import { API } from './endpoints';
import {
	uploadMediaToR2,
	type FallbackUploadParams,
	type PresignedUploadResponse,
	type R2UploadResult,
	type R2UploadType,
	type RequestUploadUrlParams,
	type UploadProgressEvent,
} from '@/lib/r2-upload';
import type { ApiResponse } from '@/types/video.types';

/**
 * Requests a pre-signed R2 PUT URL from the backend after metadata validation.
 * Note: /users/get-upload-url returns raw JSON { uploadUrl, publicId, publicUrl }.
 */
export const requestUploadUrl = async (
	params: RequestUploadUrlParams,
	signal?: AbortSignal,
): Promise<PresignedUploadResponse> => {
	const { data } = await apiClient.post<PresignedUploadResponse>(
		API.users.getUploadUrl,
		params,
		{ signal },
	);

	return data;
};

/**
 * Uploads a file via the authenticated backend proxy fallback endpoint when direct R2 PUT fails.
 */
export const uploadViaFallback = async ({
	file,
	uploadType,
	onProgress,
	signal,
}: FallbackUploadParams): Promise<R2UploadResult> => {
	const formData = new FormData();
	formData.append('uploadType', uploadType);
	formData.append('file', file);

	const { data } = await apiClient.post<ApiResponse<R2UploadResult>>(
		API.users.uploadFallback,
		formData,
		{
			signal,
			headers: {
				'Content-Type': 'multipart/form-data',
			},
			onUploadProgress: (event) => {
				if (!event.total || event.total <= 0) return;
				onProgress?.({
					loaded: event.loaded,
					total: event.total,
					percentage: Math.min(
						100,
						Math.round((event.loaded / event.total) * 100),
					),
				});
			},
		},
	);

	return data.data;
};

/**
 * Uploads any supported media file to Cloudflare R2 with retries, presign refresh,
 * and automatic backend proxy fallback.
 */
export const uploadMediaFileToR2 = ({
	file,
	uploadType,
	onProgress,
	signal,
}: {
	file: File;
	uploadType: R2UploadType;
	onProgress?: (progress: UploadProgressEvent) => void;
	signal?: AbortSignal;
}): Promise<R2UploadResult> =>
	uploadMediaToR2(
		{
			file,
			uploadType,
			onProgress,
			signal,
		},
		{
			requestPresignedUrl: requestUploadUrl,
			uploadViaFallback,
		},
	);
