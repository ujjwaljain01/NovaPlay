export const playlistQueryKeys = {
	all: ['playlists'] as const,

	lists: () => [...playlistQueryKeys.all, 'list'] as const,

	list: (userId: string) => [...playlistQueryKeys.lists(), userId] as const,

	channels: () => [...playlistQueryKeys.all, 'channel'] as const,

	channel: (userId: string, scope: 'owner' | 'public' = 'public') =>
		[...playlistQueryKeys.channels(), userId, scope] as const,

	details: () => [...playlistQueryKeys.all, 'detail'] as const,

	detail: (playlistId: string) =>
		[...playlistQueryKeys.details(), playlistId] as const,

	watchLater: () => [...playlistQueryKeys.all, 'watch-later'] as const,
};
