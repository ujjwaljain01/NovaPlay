export type NavbarSearchNavigationDirection = 'up' | 'down';

export function getNextNavbarSearchActiveIndex(
	currentIndex: number,
	direction: NavbarSearchNavigationDirection,
	resultCount: number,
): number {
	if (resultCount <= 0) return -1;
	if (currentIndex < 0) {
		return direction === 'down' ? 0 : resultCount - 1;
	}
	return direction === 'down'
		? (currentIndex + 1) % resultCount
		: (currentIndex - 1 + resultCount) % resultCount;
}

export function getSyncedSearchInputValue(
	pathname: string,
	urlQuery: string | null,
	searchRoutePath = '/search',
	urlTag: string | null = null,
): string | null {
	if (pathname === searchRoutePath) {
		if (urlQuery?.trim()) return urlQuery;
		return urlTag ? `#${urlTag.replace(/^#+/, '')}` : '';
	}
	return null;
}

export interface ContainsNodeTarget {
	contains: (other: Node | null) => boolean;
}

export function isTargetInsideNavbarSearch(
	target: unknown,
	containers: Array<ContainsNodeTarget | null | undefined>,
): boolean {
	if (!target) return false;
	if (typeof Node !== 'undefined' && !(target instanceof Node)) {
		return false;
	}
	return containers.some(
		(container) => container?.contains(target as Node) ?? false,
	);
}
