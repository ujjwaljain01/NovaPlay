import { useCallback } from 'react';
import { useIsMobile } from './useIsMobile';
import { useIsWatchPage } from './useIsWatchPage';
import {
	useToggleMobileSidebar,
	useToggleSidebar,
	useToggleWatchOverlay,
} from '@/store/sidebar.selector';

/**
 * Returns the route- and viewport-appropriate sidebar toggle handler.
 */
export function useToggleAppSidebar() {
	const isMobile = useIsMobile();
	const isWatchPage = useIsWatchPage();
	const toggleSidebar = useToggleSidebar();
	const toggleMobileSidebar = useToggleMobileSidebar();
	const toggleWatchOverlay = useToggleWatchOverlay();

	return useCallback(() => {
		if (isMobile) {
			toggleMobileSidebar();
			return;
		}
		if (isWatchPage) {
			toggleWatchOverlay();
			return;
		}
		toggleSidebar();
	}, [
		isMobile,
		isWatchPage,
		toggleMobileSidebar,
		toggleSidebar,
		toggleWatchOverlay,
	]);
}
