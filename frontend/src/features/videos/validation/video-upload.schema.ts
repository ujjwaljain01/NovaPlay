import { z } from 'zod';
import { validateMp4Header } from '@/lib/mp4-validation';

export const MAX_VIDEO_SIZE_BYTES = 500 * 1024 * 1024; // 500 MB
export const MAX_THUMBNAIL_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ACCEPTED_VIDEO_MIME_TYPES = ['video/mp4'] as const;

export const ACCEPTED_THUMBNAIL_MIME_TYPES = [
	'image/jpeg',
	'image/jpg',
	'image/png',
	'image/webp',
] as const;

const isValidMp4MimeOrExtension = (file: File): boolean => {
	if (file.type) {
		return (ACCEPTED_VIDEO_MIME_TYPES as readonly string[]).includes(
			file.type.toLowerCase(),
		);
	}
	return file.name.toLowerCase().endsWith('.mp4');
};

export const videoFileSchema = z
	.instanceof(File, { message: 'Please select a video file.' })
	.refine(
		isValidMp4MimeOrExtension,
		'Only MP4 video files (max 500 MB) are allowed.',
	)
	.refine(
		(file) => file.size > 0 && file.size <= MAX_VIDEO_SIZE_BYTES,
		'Video file size must be between 1 byte and 500 MB.',
	)
	.refine(async (file) => {
		const check = await validateMp4Header(file);
		return check.valid;
	}, 'Invalid MP4 file signature. Please select a valid MP4 video.');

export const validateSelectedMp4File = async (
	file: File,
): Promise<{ valid: boolean; error?: string }> => {
	if (!isValidMp4MimeOrExtension(file)) {
		return {
			valid: false,
			error: 'Only MP4 video files (max 500 MB) are allowed.',
		};
	}
	if (file.size <= 0 || file.size > MAX_VIDEO_SIZE_BYTES) {
		return {
			valid: false,
			error: 'Video file size must be between 1 byte and 500 MB.',
		};
	}
	const headerCheck = await validateMp4Header(file);
	if (!headerCheck.valid) {
		return {
			valid: false,
			error: headerCheck.reason ?? 'Invalid MP4 file header.',
		};
	}
	return { valid: true };
};

export const thumbnailFileSchema = z
	.instanceof(File, { message: 'Please select a thumbnail image.' })
	.refine(
		(file) =>
			(ACCEPTED_THUMBNAIL_MIME_TYPES as readonly string[]).includes(file.type),
		'Only JPG, PNG, and WebP thumbnail images are allowed.',
	)
	.refine(
		(file) => file.size <= MAX_THUMBNAIL_SIZE_BYTES,
		'Thumbnail size must be 5 MB or less.',
	);

export const videoUploadSchema = z.object({
	title: z
		.string()
		.trim()
		.min(1, 'Title is required.')
		.max(120, 'Title must be 120 characters or less.'),
	description: z
		.string()
		.trim()
		.min(1, 'Description is required.')
		.max(5000, 'Description must be 5000 characters or less.'),
	isPublished: z.boolean(),
	videoFile: videoFileSchema,
	thumbnail: thumbnailFileSchema,
});

export type VideoUploadFormValues = z.infer<typeof videoUploadSchema>;
