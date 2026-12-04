import type {
	PlaylistDetail,
	PlaylistVideoStub,
	PlaylistVisibility,
} from '../types/playlist.schemas';

export function haveSameVideoOrder(
	first: readonly Pick<PlaylistVideoStub, '_id'>[],
	second: readonly Pick<PlaylistVideoStub, '_id'>[],
): boolean {
	if (first.length !== second.length) {
		return false;
	}
	return first.every((video, index) => video._id === second[index]?._id);
}

export function swapVideoAtOffset<T>(
	videos: readonly T[],
	index: number,
	offset: -1 | 1,
): T[] | null {
	const targetIndex = index + offset;
	if (
		index < 0 ||
		index >= videos.length ||
		targetIndex < 0 ||
		targetIndex >= videos.length
	) {
		return null;
	}

	const next = [...videos];
	const current = next[index];
	next[index] = next[targetIndex];
	next[targetIndex] = current;
	return next;
}

export function applyOptimisticPlaylistOrder(
	playlist: PlaylistDetail | undefined,
	playlistId: string,
	videos: PlaylistVideoStub[],
): PlaylistDetail | undefined {
	if (!playlist || playlist._id !== playlistId) {
		return playlist;
	}
	return {
		...playlist,
		videos,
	};
}

export function buildPlaylistReorderAnnouncement(
	title: string,
	newIndex: number,
	total: number,
): string {
	return `Moved ${title} to position ${newIndex + 1} of ${total}`;
}

export interface PlaylistSaveChangesInput {
	initialName: string;
	initialDescription: string;
	initialVisibility?: PlaylistVisibility;
	draftName: string;
	draftDescription: string;
	draftVisibility?: PlaylistVisibility;
	initialVideos: readonly Pick<PlaylistVideoStub, '_id'>[];
	draftVideos: readonly Pick<PlaylistVideoStub, '_id'>[];
	isSystem: boolean;
}

export interface PlaylistSaveChangesResult {
	metadataChanged: boolean;
	visibilityChanged: boolean;
	orderChanged: boolean;
	normalizedName: string;
	normalizedDescription: string;
}

export function getPlaylistSaveChanges({
	initialName,
	initialDescription,
	initialVisibility = 'private',
	draftName,
	draftDescription,
	draftVisibility = initialVisibility,
	initialVideos,
	draftVideos,
	isSystem,
}: PlaylistSaveChangesInput): PlaylistSaveChangesResult {
	const normalizedName = draftName.trim();
	const normalizedDescription = draftDescription.trim();
	const visibilityChanged = !isSystem && draftVisibility !== initialVisibility;
	const metadataChanged =
		!isSystem &&
		(normalizedName !== initialName.trim() ||
			normalizedDescription !== initialDescription.trim() ||
			visibilityChanged);
	const orderChanged = !haveSameVideoOrder(initialVideos, draftVideos);

	return {
		metadataChanged,
		visibilityChanged,
		orderChanged,
		normalizedName,
		normalizedDescription,
	};
}
