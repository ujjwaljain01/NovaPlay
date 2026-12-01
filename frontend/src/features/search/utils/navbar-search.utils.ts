import type { SearchContentParams } from '../api/search.api';
import type {
	SearchDate,
	SearchResponse,
	SearchResult,
	SearchType,
} from '../types/search.schemas';

const PREVIEW_LIMIT = 4;
const MAX_HASHTAG_SUGGESTIONS = 5;

export type NavbarSearchResultKind =
	| 'video'
	| 'tweet'
	| 'channel'
	| 'playlist'
	| 'hashtag';

export interface NavbarSearchSuggestion {
	id: string;
	kind: NavbarSearchResultKind;
	label: string;
	description?: string;
	route: string;
}

export interface NavbarSearchGroup {
	key: NavbarSearchResultKind;
	label: string;
	items: NavbarSearchSuggestion[];
}

export function getNavbarSearchScopes(type: SearchType): SearchType[] {
	return type === 'all' ? ['all', 'channel', 'playlist'] : [type];
}

export function buildNavbarSearchRequestParams(
	query: string,
	type: SearchType,
	date: SearchDate,
): SearchContentParams[] {
	const trimmedQuery = query.trim();
	return getNavbarSearchScopes(type).map((scope) => ({
		q: trimmedQuery,
		type: scope,
		date,
		page: 1,
		limit: PREVIEW_LIMIT,
	}));
}

export function buildNavbarSearchRoute(
	query: string,
	type: SearchType,
	date: SearchDate,
): string | null {
	const trimmedQuery = query.trim();
	if (!trimmedQuery) return null;
	return `/search?q=${encodeURIComponent(trimmedQuery)}&type=${type}&date=${date}`;
}

function extractHashtags(value: string): string[] {
	return [...value.matchAll(/(?:^|[\s(])#([a-zA-Z0-9_]{1,50})/g)].map(
		(match) => `#${match[1].toLowerCase()}`,
	);
}

function normalizeHashtag(value: string): string {
	return `#${value.replace(/^#+/, '').toLowerCase()}`;
}

function mapResultToSuggestion(
	result: SearchResult,
): NavbarSearchSuggestion {
	if (result.contentType === 'video') {
		return {
			id: `video:${result._id}`,
			kind: 'video',
			label: result.title,
			description: result.owner.fullName,
			route: `/watch/${result._id}`,
		};
	}

	if (result.contentType === 'tweet') {
		return {
			id: `tweet:${result._id}`,
			kind: 'tweet',
			label: result.content,
			description: `@${result.owner.username}`,
			route: `/tweets/${result._id}`,
		};
	}

	if (result.contentType === 'channel') {
		return {
			id: `channel:${result._id}`,
			kind: 'channel',
			label: result.fullName,
			description: `@${result.username}`,
			route: `/channel/${result.username}`,
		};
	}

	return {
		id: `playlist:${result._id}`,
		kind: 'playlist',
		label: result.name,
		description: result.owner.fullName,
		route: `/playlists/${result._id}`,
	};
}

export function buildNavbarSearchGroups(
	responses: SearchResponse[],
	query: string,
): NavbarSearchGroup[] {
	const results = responses.flatMap((response) => response.results);
	const typedQuery = query.trim();
	const hashtagFragment = typedQuery.replace(/^#+/, '').toLowerCase();
	const hashtags = new Set<string>();

	for (const result of results) {
		if (result.contentType === 'video') {
			for (const hashtag of extractHashtags(
				`${result.title} ${result.description}`,
			)) {
				hashtags.add(hashtag);
			}
		} else if (result.contentType === 'tweet') {
			for (const hashtag of result.hashtags) {
				hashtags.add(normalizeHashtag(hashtag));
			}
		}
	}

	const matchingHashtags = Array.from(hashtags).filter((hashtag) =>
		hashtag.includes(`#${hashtagFragment}`),
	);
	if (typedQuery.startsWith('#') && hashtagFragment.length > 0) {
		matchingHashtags.unshift(normalizeHashtag(hashtagFragment));
	}

	const hashtagItems = Array.from(new Set(matchingHashtags))
		.slice(0, MAX_HASHTAG_SUGGESTIONS)
		.map((hashtag) => ({
			id: `hashtag:${hashtag}`,
			kind: 'hashtag' as const,
			label: hashtag,
			description: 'Explore videos and posts',
			route: `/search?tag=${encodeURIComponent(hashtag.slice(1))}`,
		}));

	const groupedResults: Record<Exclude<NavbarSearchResultKind, 'hashtag'>, SearchResult['contentType']> = {
		video: 'video',
		tweet: 'tweet',
		channel: 'channel',
		playlist: 'playlist',
	};
	const labels: Record<NavbarSearchResultKind, string> = {
		video: 'Videos',
		tweet: 'Tweets',
		channel: 'Channels',
		playlist: 'Playlists',
		hashtag: '#Hashtags',
	};
	const categoryGroups = (
		Object.entries(groupedResults) as Array<
			[Exclude<NavbarSearchResultKind, 'hashtag'>, SearchResult['contentType']]
		>
	).map(([key, contentType]) => ({
		key,
		label: labels[key],
		items: results
			.filter((result) => result.contentType === contentType)
			.map(mapResultToSuggestion),
	}));

	return [...categoryGroups, {
		key: 'hashtag',
		label: labels.hashtag,
		items: hashtagItems,
	}];
}
