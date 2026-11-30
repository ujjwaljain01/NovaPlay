import { useLocation } from 'react-router-dom';
import { isWatchRoutePath } from './watch-route';

/**
 * Detects whether the active route is a Video Watch or Tweet Watch page.
 */
export function useIsWatchPage(): boolean {
	const { pathname } = useLocation();
	return isWatchRoutePath(pathname);
}
