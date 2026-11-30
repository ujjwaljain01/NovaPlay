import type { SearchDate, SearchType } from '../types/search.schemas.ts';

export const SEARCH_TYPE_OPTIONS: Array<{ value: SearchType; label: string }> =
	[
		{ value: 'all', label: 'All' },
		{ value: 'video', label: 'Videos' },
		{ value: 'channel', label: 'Channels' },
		{ value: 'playlist', label: 'Playlists' },
		{ value: 'tweets', label: 'Tweets' },
	];

export const SEARCH_DATE_OPTIONS: Array<{ value: SearchDate; label: string }> =
	[
		{ value: 'anytime', label: 'Anytime' },
		{ value: 'today', label: 'Today' },
		{ value: 'week', label: 'This week' },
		{ value: 'month', label: 'This month' },
		{ value: 'year', label: 'This year' },
	];

const VALID_DATES = new Set<string>(SEARCH_DATE_OPTIONS.map((o) => o.value));

export function normalizeSearchDate(raw: string | null | undefined): SearchDate {
	if (raw && VALID_DATES.has(raw)) {
		return raw as SearchDate;
	}
	return 'anytime';
}

export function getSearchDateLabel(raw: string | null | undefined): string {
	const normalized = normalizeSearchDate(raw);
	return (
		SEARCH_DATE_OPTIONS.find((option) => option.value === normalized)
			?.label ?? 'Anytime'
	);
}

export function buildUpdatedSearchParams(
	current: URLSearchParams,
	key: 'type' | 'date',
	value: string,
): URLSearchParams {
	const next = new URLSearchParams(current);
	next.set(key, value);
	next.delete('page');
	return next;
}
