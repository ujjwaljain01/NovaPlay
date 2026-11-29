// src/components/navigation/sidebar/Sidebar.tsx

import { useIsMobile } from '@/hooks/useIsMobile';
import { useIsWatchPage } from '@/hooks/useIsWatchPage';

import { DesktopSidebar } from './DesktopSidebar';
import { MobileSidebar } from './MobileSidebar';
import { WatchOverlaySidebar } from './WatchOverlaySidebar';

export function Sidebar() {
	const isMobile = useIsMobile();
	const isWatchPage = useIsWatchPage();

	if (isMobile) {
		return <MobileSidebar />;
	}

	if (isWatchPage) {
		return <WatchOverlaySidebar />;
	}

	return <DesktopSidebar />;
}
