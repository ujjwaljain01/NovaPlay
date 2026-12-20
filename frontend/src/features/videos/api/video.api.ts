// src/features/videos/api/video.api.ts

import {
	API,
	apiClient,
	requestUploadUrl,
	uploadMediaFileToR2,
	uploadViaFallback,
} from '@/api';
import {
	uploadVideoWithCmafPipeline as runUploadVideoWithCmafPipeline,
	type CompleteVideoUploadPayload,
	type CompleteVideoUploadResponse,
	type RawVideoUploadUrlResponse,
	type RequestRawVideoUploadUrlPayload,
	type UploadCmafVideoDeps,
	type UploadCmafVideoParams,
} from '@/lib/cmaf-upload';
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
	VideoLifecycleStatus,
	VideoPlaybackMetadata,
	VideoProcessingMetadata,
	VideoSourceMetadata,
} from '@/types/video.types';
import {
	EnrichedVideoSchema,
	type EnrichedVideo,
} from '../types/video.schemas';

export type {
	CompleteVideoUploadPayload,
	CompleteVideoUploadResponse,
	RawVideoUploadUrlResponse,
	RequestRawVideoUploadUrlPayload,
	UploadCmafVideoDeps,
	UploadCmafVideoParams,
};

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
		API.videos.all,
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

export interface VideoStatusResponse {
	videoId: string;
	status: VideoLifecycleStatus | null;
	source: VideoSourceMetadata | null;
	playback: VideoPlaybackMetadata | null;
	processing: VideoProcessingMetadata | null;
	thumbnailKey: string | null;
	thumbnailUrl: string | null;
	hlsUrl: string | null;
	fallbackVideoUrl: string | null;
	availableResolutions: number[];
}

export const requestRawVideoUploadUrl = async (
	payload: RequestRawVideoUploadUrlPayload,
	signal?: AbortSignal,
): Promise<RawVideoUploadUrlResponse> => {
	const { data } = await apiClient.post<ApiResponse<RawVideoUploadUrlResponse>>(
		API.videos.uploadUrl,
		payload,
		{ signal },
	);
	return data.data;
};

export const completeVideoUpload = async (
	videoId: string,
	payload: CompleteVideoUploadPayload,
	signal?: AbortSignal,
): Promise<CompleteVideoUploadResponse> => {
	const { data } = await apiClient.post<ApiResponse<CompleteVideoUploadResponse>>(
		API.videos.uploadComplete(videoId),
		payload,
		{ signal },
	);
	return data.data;
};

export const getVideoStatus = async (
	videoId: string,
	signal?: AbortSignal,
): Promise<VideoStatusResponse> => {
	const { data } = await apiClient.get<ApiResponse<VideoStatusResponse>>(
		API.videos.status(videoId),
		{ signal },
	);
	return data.data;
};

export const retryVideoTranscode = async (
	videoId: string,
): Promise<CompleteVideoUploadResponse> => {
	const { data } = await apiClient.post<ApiResponse<CompleteVideoUploadResponse>>(
		API.videos.retry(videoId),
	);
	return data.data;
};

export async function uploadVideoWithCmafPipeline(
	params: UploadCmafVideoParams,
	deps: Partial<UploadCmafVideoDeps> = {},
): Promise<CompleteVideoUploadResponse> {
	return runUploadVideoWithCmafPipeline(params, {
		validateMp4Header: deps.validateMp4Header,
		requestRawVideoUploadUrl:
			deps.requestRawVideoUploadUrl ?? requestRawVideoUploadUrl,
		uploadRawVideoPut: deps.uploadRawVideoPut ?? uploadBinaryToR2,
		uploadThumbnail: deps.uploadThumbnail ?? uploadMediaFileToR2,
		completeVideoUpload: deps.completeVideoUpload ?? completeVideoUpload,
	});
}

export interface PublishVideoPayload {
	videoId?: string;
	title: string;
	description: string;
	s3Key: string;
	thumbnailKey?: string | null;
	durationSec: number;
	isPublished?: boolean;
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
		API.videos.byId(videoId),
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
		API.videos.togglePublish(videoId),
	);

	return data.data;
};
