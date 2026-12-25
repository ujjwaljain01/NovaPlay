import type { StudioVideo } from '../types/studio.schemas';

export type StudioVideoSort = 'latest' | 'most-viewed' | 'trending';
export type StudioVideoVisibilityFilter = 'all' | 'public' | 'private';
export type StudioVideoStatusFilter = 'all' | 'ready' | 'processing' | 'failed';

export const STUDIO_VIDEO_SORT_OPTIONS: ReadonlyArray<{
	value: StudioVideoSort;
	label: string;
}> = [
	{ value: 'latest', label: 'Latest' },
	{ value: 'most-viewed', label: 'Most Viewed' },
	{ value: 'trending', label: 'Trending' },
];

export const STUDIO_VIDEO_VISIBILITY_OPTIONS: ReadonlyArray<{
	value: StudioVideoVisibilityFilter;
	label: string;
}> = [
	{ value: 'all', label: 'All' },
	{ value: 'public', label: 'Public' },
	{ value: 'private', label: 'Private' },
];

export const STUDIO_VIDEO_STATUS_OPTIONS: ReadonlyArray<{
	value: StudioVideoStatusFilter;
	label: string;
}> = [
	{ value: 'all', label: 'All statuses' },
	{ value: 'ready', label: 'Ready' },
	{ value: 'processing', label: 'Processing' },
	{ value: 'failed', label: 'Failed' },
];

export function getStudioVideoStatusFilterLabel(
	status: StudioVideoStatusFilter,
): string {
	return (
		STUDIO_VIDEO_STATUS_OPTIONS.find((option) => option.value === status)
			?.label ?? 'All statuses'
	);
}

export function matchesStudioVideoFilters(
	video: Pick<StudioVideo, 'isPublished' | 'status'>,
	visibility: StudioVideoVisibilityFilter,
	status: StudioVideoStatusFilter,
): boolean {
	if (visibility === 'public' && !video.isPublished) return false;
	if (visibility === 'private' && video.isPublished) return false;

	if (status === 'ready') {
		return !video.status || video.status === 'READY';
	}
	if (status === 'processing') {
		return (
			video.status === 'QUEUED' ||
			video.status === 'PROCESSING' ||
			video.status === 'UPLOADING'
		);
	}
	if (status === 'failed') {
		return video.status === 'FAILED';
	}
	return true;
}

export interface FilterAndSortStudioVideosOptions {
	visibility: StudioVideoVisibilityFilter;
	status: StudioVideoStatusFilter;
	sortBy: StudioVideoSort;
	trendingReferenceTime?: number;
}

export function filterAndSortStudioVideos(
	videos: ReadonlyArray<StudioVideo>,
	{
		visibility,
		status,
		sortBy,
		trendingReferenceTime,
	}: FilterAndSortStudioVideosOptions,
): StudioVideo[] {
	const filtered = videos.filter((video) =>
		matchesStudioVideoFilters(video, visibility, status),
	);

	if (sortBy === 'most-viewed') {
		return [...filtered].sort((a, b) => b.views - a.views);
	}

	if (sortBy === 'trending' && trendingReferenceTime !== undefined) {
		const getVelocity = (video: StudioVideo) => {
			const hoursSincePublished = Math.max(
				0,
				(trendingReferenceTime - new Date(video.createdAt).getTime()) /
					3_600_000,
			);
			return video.views / Math.pow(hoursSincePublished + 2, 1.5);
		};
		return [...filtered].sort((a, b) => getVelocity(b) - getVelocity(a));
	}

	return [...filtered].sort(
		(a, b) =>
			new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
	);
}
