const WATCH_ROUTE_PATTERNS = [/^\/watch\/[^/]+\/?$/, /^\/tweets\/[^/]+\/?$/];

/**
 * Returns true when the given pathname represents a Video Watch or Tweet Watch page.
 */
export function isWatchRoutePath(pathname: string): boolean {
	return WATCH_ROUTE_PATTERNS.some((pattern) => pattern.test(pathname));
}
