/* ----------------------------- */
/* Video Lifecycle & Subdocs     */
/* ----------------------------- */

export type VideoLifecycleStatus =
	| 'UPLOADING'
	| 'PROCESSING'
	| 'READY'
	| 'FAILED';

export interface VideoSourceMetadata {
	s3Key?: string | null;
	mimeType?: string | null;
	sizeBytes?: number | null;
	durationSec?: number | null;
	width?: number | null;
	height?: number | null;
	isWebPlayable?: boolean | null;
}

export interface VideoPlaybackMetadata {
	hlsManifestKey?: string | null;
	thumbnailKey?: string | null;
	availableResolutions?: number[] | null;
	packaging?: 'CMAF' | null;
}

export interface VideoProcessingMetadata {
	jobId?: string | null;
	progress?: number | null;
	error?: string | null;
	startedAt?: string | null;
	completedAt?: string | null;
}

/* ----------------------------- */
/* Video Owner                   */
/* ----------------------------- */

export interface VideoOwner {
	_id: string;
	fullName: string;
	username: string;
	avatar: string;
	isVerified?: boolean;
}

export interface VideoCardData {
	_id: string;
	title: string;
	thumbnail: string;
	duration: number;
	views: number;
	createdAt: string;
	owner: VideoOwner;
}

/* ----------------------------- */
/* Video                         */
/* ----------------------------- */

export interface Video {
	_id: string;

	title: string;
	description: string;

	videoFile?: string;
	videoPublicId?: string;

	thumbnail: string;
	thumbnailPublicId?: string;

	status?: VideoLifecycleStatus;
	source?: VideoSourceMetadata;
	playback?: VideoPlaybackMetadata;
	processing?: VideoProcessingMetadata;
	hlsUrl?: string | null;
	rawUrl?: string | null;
	thumbnailUrl?: string | null;

	owner: VideoOwner;

	duration: number;

	views: number;

	isPublished: boolean;
	isLiked?: boolean;

	createdAt: string;
	updatedAt: string;
}

/* ----------------------------- */
/* Pagination                    */
/* ----------------------------- */

export interface PaginationMeta {
	nextCursor: string | null;

	hasNextPage: boolean;
}

/* ----------------------------- */
/* Get All Videos Response        */
/* ----------------------------- */

export interface GetVideosResponse extends PaginationMeta {
	docs: Video[];
}

/* ----------------------------- */
/* Generic API Response           */
/* ----------------------------- */

export interface ApiResponse<T> {
	statusCode: number;

	data: T;

	message: string;

	success: boolean;
}

/* ----------------------------- */
/* API Query Params              */
/* ----------------------------- */

export interface GetVideosParams {
	filter?: 'all' | 'recently_uploaded' | 'new_to_you' | 'watched';
	page?: number;

	limit?: number;

	query?: string;

	sortBy?: string;

	sortType?: 'asc' | 'desc';

	userId?: string;
}
