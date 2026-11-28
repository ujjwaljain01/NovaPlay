// src/features/videos/api/video.api.ts

import {
	API,
	apiClient,
	requestUploadUrl,
	uploadMediaFileToR2,
	uploadViaFallback,
} from '@/api';
import {
	uploadBinaryWithXhr as uploadBinaryToR2,
	type PresignedUploadResponse,
	type R2UploadType,
	type RequestUploadUrlParams,
	type UploadBinaryToR2Params,
	type UploadProgressEvent,
} from '@/lib/r2-upload';

import type {
	ApiResponse,
	GetVideosResponse,
	Video,
} from '@/types/video.types';
import {
	EnrichedVideoSchema,
	type EnrichedVideo,
} from '../types/video.schemas';

export interface GetVideosParams {
	filter?: 'all' | 'recently_uploaded' | 'new_to_you' | 'watched';
	page?: number;

	limit?: number;

	query?: string;

	sortBy?: string;

	sortType?: 'asc' | 'desc';

	userId?: string;
}

export const getVideos = async (params: GetVideosParams = {}) => {
	const { data } = await apiClient.get<ApiResponse<GetVideosResponse>>(
		'/videos',
		{
			params,
		},
	);

	return data.data;
};

export const getVideo = async (videoId: string): Promise<EnrichedVideo> => {
	const { data } = await apiClient.get<ApiResponse<unknown>>(
		API.videos.byId(videoId),
	);

	return EnrichedVideoSchema.parse(data.data);
};

export const incrementVideoViews = async (videoId: string): Promise<number> => {
	const { data } = await apiClient.patch<ApiResponse<number>>(
		API.videos.incrementViews(videoId),
	);

	return data.data;
};

export {
	requestUploadUrl,
	uploadBinaryToR2,
	uploadMediaFileToR2,
	uploadViaFallback,
};
export type {
	PresignedUploadResponse,
	R2UploadType,
	RequestUploadUrlParams,
	UploadBinaryToR2Params,
	UploadProgressEvent,
};

export interface PublishVideoPayload {
	title: string;
	description: string;
	videoFile: string;
	videoPublicId: string;
	thumbnail: string;
	thumbnailPublicId: string;
	duration: number;
}

export const publishVideo = async (payload: PublishVideoPayload) => {
	const { data } = await apiClient.post<ApiResponse<Video>>(
		API.videos.all,
		payload,
	);

	return data.data;
};

export const deleteVideo = async (videoId: string) => {
	const { data } = await apiClient.delete<ApiResponse<null>>(
		`/videos/${videoId}`,
	);

	return data.data;
};

export const toggleVideoLike = async (videoId: string) => {
	const { data } = await apiClient.post<ApiResponse<unknown>>(
		API.likes.toggleVideo(videoId),
	);

	return data.data;
};

export const getLikedVideos = async () => {
	const { data } = await apiClient.get<ApiResponse<Video[]>>(
		'/likes/videos',
	);

	return data.data;
};

export const toggleVideoPublish = async (videoId: string) => {
	const { data } = await apiClient.patch<ApiResponse<Video>>(
		`/videos/${videoId}/toggle-publish`,
	);

	return data.data;
};
