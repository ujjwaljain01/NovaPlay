import type { Playlist, PlaylistVisibility } from '../types/playlist.schemas';

export type PlaylistVisibilityFilter = 'all' | PlaylistVisibility;

export function filterPlaylistsByVisibility(
	playlists: Playlist[],
	filter: PlaylistVisibilityFilter,
): Playlist[] {
	if (filter === 'all') {
		return playlists;
	}
	return playlists.filter(
		(playlist) => (playlist.visibility ?? 'private') === filter,
	);
}

export function getPlaylistVisibilityCounts(playlists: Playlist[]): {
	all: number;
	public: number;
	private: number;
} {
	let publicCount = 0;
	let privateCount = 0;

	for (const playlist of playlists) {
		if ((playlist.visibility ?? 'private') === 'public') {
			publicCount += 1;
		} else {
			privateCount += 1;
		}
	}

	return {
		all: playlists.length,
		public: publicCount,
		private: privateCount,
	};
}
