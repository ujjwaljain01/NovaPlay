export const CONTENT_GRID = {
	VIDEO: 'video',
	TWEET: 'tweet',
	PLAYLIST: 'playlist',
	CHANNEL: 'channel',
} as const;

export const CONTENT_GRID_CLASSES = {
	VIDEO: 'grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3',
	TWEET: 'grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3',
	PLAYLIST: 'grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3',
	CHANNEL_TWEETS: 'grid grid-cols-1 gap-4 md:grid-cols-2',
} as const;

