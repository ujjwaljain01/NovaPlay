export type ServerFeedFilterId =
	| 'all'
	| 'recently_uploaded'
	| 'new_to_you'
	| 'watched';

export type TopicFeedFilterId =
	| 'topic-music'
	| 'topic-gaming'
	| 'topic-tech'
	| 'topic-podcasts'
	| 'topic-coding'
	| 'topic-live'
	| 'topic-news'
	| 'topic-sports'
	| 'topic-comedy'
	| 'topic-design';

export type FeedFilterId = ServerFeedFilterId | TopicFeedFilterId;
export interface FeedFilter {
	id: FeedFilterId;
	label: string;
	kind: 'server' | 'topic';
	filter?: ServerFeedFilterId;
}

export const serverFeedFilters: FeedFilter[] = [
	{ id: 'all', label: 'All', kind: 'server', filter: 'all' },
	{ id: 'recently_uploaded', label: 'Recently Uploaded', kind: 'server', filter: 'recently_uploaded' },
	{ id: 'new_to_you', label: 'New to you', kind: 'server', filter: 'new_to_you' },
	{ id: 'watched', label: 'Watched', kind: 'server', filter: 'watched' },
];

// TODO: Replace with ML recommendation endpoint
export const topicFeedFilters: FeedFilter[] = [
	{ id: 'topic-music', label: 'Music', kind: 'topic' },
	{ id: 'topic-gaming', label: 'Gaming', kind: 'topic' },
	{ id: 'topic-tech', label: 'Tech', kind: 'topic' },
	{ id: 'topic-podcasts', label: 'Podcasts', kind: 'topic' },
	{ id: 'topic-coding', label: 'Coding', kind: 'topic' },
	{ id: 'topic-live', label: 'Live', kind: 'topic' },
	{ id: 'topic-news', label: 'News', kind: 'topic' },
	{ id: 'topic-sports', label: 'Sports', kind: 'topic' },
	{ id: 'topic-comedy', label: 'Comedy', kind: 'topic' },
	{ id: 'topic-design', label: 'Design', kind: 'topic' },
];

export type TweetFeedFilterId = 'all' | 'recently_uploaded';

export const feedFilters = [...serverFeedFilters, ...topicFeedFilters] as const;
export const getServerFeedFilter = (id: FeedFilterId): ServerFeedFilterId | null =>
	serverFeedFilters.find((filter) => filter.id === id)?.filter ?? null;

export const getTweetFeedFilter = (
	filter: ServerFeedFilterId,
): TweetFeedFilterId | null =>
	filter === 'all' || filter === 'recently_uploaded' ? filter : null;
