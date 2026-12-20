import { validateMp4Header } from './mp4-validation.ts';
import type {
	R2UploadResult,
	UploadBinaryToR2Params,
	UploadProgressEvent,
} from './r2-upload.ts';
import type {
	Video,
	VideoLifecycleStatus,
} from '../types/video.types.ts';

export interface RequestRawVideoUploadUrlPayload {
	fileName: string;
	fileType: string;
	fileSize: number;
	title?: string;
	description?: string;
	thumbnailKey?: string;
	isPublished?: boolean;
	durationSec?: number;
	videoId?: string;
}

export interface RawVideoUploadUrlResponse {
	videoId: string;
	s3Key: string;
	r2Key?: string;
	uploadUrl: string;
}

export interface CompleteVideoUploadPayload {
	s3Key?: string;
	title?: string;
	description?: string;
	thumbnailKey?: string;
	isPublished?: boolean;
	sizeBytes?: number;
	durationSec?: number;
}

export interface CompleteVideoUploadResponse {
	video: Video;
	thumbnailUrl: string | null;
	hlsUrl: string | null;
	fallbackVideoUrl: string | null;
	availableResolutions: number[];
	videoId: string;
	s3Key: string;
	status: VideoLifecycleStatus;
	jobId: string | null;
}

export interface UploadCmafVideoParams {
	title: string;
	description: string;
	isPublished: boolean;
	videoFile: File;
	thumbnail: File;
	durationSec: number;
	signal?: AbortSignal;
	onVideoProgress?: (event: UploadProgressEvent) => void;
	onThumbnailProgress?: (event: UploadProgressEvent) => void;
	onFinalizing?: () => void;
}

export interface UploadCmafVideoDeps {
	validateMp4Header?: (file: Blob) => Promise<{ valid: boolean; reason?: string }>;
	requestRawVideoUploadUrl: (
		payload: RequestRawVideoUploadUrlPayload,
		signal?: AbortSignal,
	) => Promise<RawVideoUploadUrlResponse>;
	uploadRawVideoPut: (params: UploadBinaryToR2Params) => Promise<void>;
	uploadThumbnail: (params: {
		file: File;
		uploadType: 'thumbnail';
		onProgress?: (progress: UploadProgressEvent) => void;
		signal?: AbortSignal;
	}) => Promise<R2UploadResult>;
	completeVideoUpload: (
		videoId: string,
		payload: CompleteVideoUploadPayload,
		signal?: AbortSignal,
	) => Promise<CompleteVideoUploadResponse>;
}

/**
 * Executes the Instant-Play CMAF upload pipeline:
 * 1) 12-byte MP4 magic-byte pre-check
 * 2) POST /api/v1/videos/upload-url -> videos/{videoId}/raw/{sanitizedFilename} presigned PUT
 * 3) Parallel thumbnail upload + presigned PUT upload of the raw MP4 file
 * 4) POST /api/v1/videos/:videoId/upload-complete (4 KB server validation + BullMQ enqueue)
 */
export async function uploadVideoWithCmafPipeline(
	params: UploadCmafVideoParams,
	deps: UploadCmafVideoDeps,
): Promise<CompleteVideoUploadResponse> {
	const checkMp4 = deps.validateMp4Header ?? validateMp4Header;
	const mp4Check = await checkMp4(params.videoFile);
	if (!mp4Check.valid) {
		throw new Error(
			mp4Check.reason ??
				'Invalid MP4 file signature. Only genuine MP4 files are supported.',
		);
	}

	const presigned = await deps.requestRawVideoUploadUrl(
		{
			fileName: params.videoFile.name || 'source.mp4',
			fileType: 'video/mp4',
			fileSize: params.videoFile.size,
			title: params.title.trim(),
			description: params.description.trim(),
			isPublished: params.isPublished,
			durationSec: params.durationSec,
		},
		params.signal,
	);

	const [, thumbnailUploaded] = await Promise.all([
		deps.uploadRawVideoPut({
			uploadUrl: presigned.uploadUrl,
			file: params.videoFile,
			contentType: 'video/mp4',
			signal: params.signal,
			timeoutMs: 300_000,
			onProgress: params.onVideoProgress,
		}),
		deps.uploadThumbnail({
			file: params.thumbnail,
			uploadType: 'thumbnail',
			signal: params.signal,
			onProgress: params.onThumbnailProgress,
		}),
	]);

	params.onFinalizing?.();

	return deps.completeVideoUpload(
		presigned.videoId,
		{
			s3Key: presigned.s3Key,
			title: params.title.trim(),
			description: params.description.trim(),
			thumbnailKey: thumbnailUploaded.publicId,
			isPublished: params.isPublished,
			sizeBytes: params.videoFile.size,
			durationSec: params.durationSec,
		},
		params.signal,
	);
}
