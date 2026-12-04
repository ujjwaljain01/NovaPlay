import type {
	Playlist,
	PlaylistDetail,
	PlaylistVideoStub,
} from '../types/playlist.schemas';

export function buildFallbackWatchLaterStub(
	videoId: string,
	video?: Partial<PlaylistVideoStub>,
): PlaylistVideoStub {
	return {
		_id: videoId,
		title: video?.title ?? 'Saved video',
		thumbnail: video?.thumbnail ?? '',
		duration: video?.duration ?? 0,
		owner: video?.owner,
	};
}

export function addVideoToPlaylistDetailOptimistically(
	detail: PlaylistDetail | undefined,
	video: PlaylistVideoStub,
): PlaylistDetail | undefined {
	if (!detail) return detail;
	if (detail.videos.some((item) => item._id === video._id)) {
		return detail;
	}
	return {
		...detail,
		videos: [...detail.videos, video],
	};
}

export function addVideoToPlaylistListOptimistically(
	playlists: Playlist[] | undefined,
	videoId: string,
	watchLaterPlaylistId?: string,
	thumbnail?: string,
): Playlist[] | undefined {
	if (!playlists) return playlists;

	return playlists.map((playlist) => {
		const isWatchLater =
			playlist.systemType === 'watch_later' ||
			(Boolean(watchLaterPlaylistId) && playlist._id === watchLaterPlaylistId);
		if (!isWatchLater) return playlist;

		const currentVideos = playlist.videos ?? [];
		if (currentVideos.includes(videoId)) {
			return playlist;
		}
		const nextVideos = [...currentVideos, videoId];
		return {
			...playlist,
			videos: nextVideos,
			totalVideos: Math.max(playlist.totalVideos ?? 0, 0) + 1,
			firstVideoThumbnail:
				playlist.firstVideoThumbnail || thumbnail || playlist.firstVideoThumbnail,
		};
	});
}
