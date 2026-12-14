import { z } from 'zod';

export const VideoLifecycleStatusSchema = z.enum([
	'UPLOADING',
	'PROCESSING',
	'READY',
	'FAILED',
]);

export const VideoSourceSchema = z.object({
	s3Key: z.string().nullish(),
	mimeType: z.string().nullish(),
	sizeBytes: z.number().nullish(),
	durationSec: z.number().nullish(),
	width: z.number().nullish(),
	height: z.number().nullish(),
	isWebPlayable: z.boolean().nullish().transform((v) => v ?? false),
});

export const VideoPlaybackSchema = z.object({
	hlsManifestKey: z.string().nullish(),
	thumbnailKey: z.string().nullish(),
	availableResolutions: z.array(z.number()).nullish().transform((v) => v ?? []),
	packaging: z.enum(['CMAF']).nullish(),
});

export const VideoProcessingSchema = z.object({
	jobId: z.string().nullish(),
	progress: z.number().nullish().transform((v) => v ?? 0),
	error: z.string().nullish(),
	startedAt: z.string().nullish(),
	completedAt: z.string().nullish(),
});

export const EnrichedVideoOwnerSchema = z.object({
	_id: z.string(),
	username: z.string(),
	fullName: z.string(),
	avatar: z.string().nullish().transform((v) => v ?? ''),
	subscribersCount: z.number().nullish().transform((v) => Math.max(0, v ?? 0)),
});

export type EnrichedVideoOwner = z.infer<typeof EnrichedVideoOwnerSchema>;

const RawVideoOwnerFallbackSchema = z.string().transform(
	(id): EnrichedVideoOwner => ({
		_id: id,
		username: 'creator',
		fullName: 'Nova Creator',
		avatar: '',
		subscribersCount: 0,
	}),
);

export const EnrichedVideoSchema = z.object({
	_id: z.string(),
	title: z.string().nullish().transform((v) => v ?? 'Untitled Video'),
	description: z.string().nullish().transform((v) => v ?? ''),
	videoFile: z.string().nullish().transform((v) => v ?? ''),
	videoPublicId: z.string().nullish().transform((v) => v ?? ''),
	thumbnail: z.string().nullish().transform((v) => v ?? ''),
	thumbnailPublicId: z.string().nullish().transform((v) => v ?? ''),
	status: VideoLifecycleStatusSchema.nullish(),
	source: VideoSourceSchema.nullish(),
	playback: VideoPlaybackSchema.nullish(),
	processing: VideoProcessingSchema.nullish(),
	hlsUrl: z.string().nullish(),
	rawUrl: z.string().nullish(),
	thumbnailUrl: z.string().nullish(),
	owner: z.union([EnrichedVideoOwnerSchema, RawVideoOwnerFallbackSchema]),
	duration: z.number().nullish().transform((v) => Math.max(0, v ?? 0)),
	views: z.number().nullish().transform((v) => Math.max(0, v ?? 0)),
	isPublished: z.boolean().nullish().transform((v) => v ?? true),
	isLiked: z.boolean().nullish().transform((v) => v ?? false),
	isSubscribed: z.boolean().nullish().transform((v) => v ?? false),
	likeCount: z.number().nullish().transform((v) => Math.max(0, v ?? 0)),
	createdAt: z.string(),
	updatedAt: z.string(),
});

export type EnrichedVideo = z.infer<typeof EnrichedVideoSchema>;
