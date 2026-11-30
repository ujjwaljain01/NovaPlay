export function normalizeSearchQuery(raw: string): string {
	return raw.trim();
}

export function buildSearchRoute(rawQuery: string): string | null {
	const trimmed = normalizeSearchQuery(rawQuery);
	if (!trimmed) return null;
	return `/search?q=${encodeURIComponent(trimmed)}`;
}

export function getSyncedSearchInputValue(
	pathname: string,
	urlQuery: string | null,
	searchRoutePath = '/search',
): string | null {
	if (pathname === searchRoutePath) {
		return urlQuery ?? '';
	}
	return null;
}
