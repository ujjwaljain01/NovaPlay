import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { SIDEBAR_WIDTH } from '@/constants/layout';
import { useNavigation } from '@/hooks/use-navigation';
import {
	useCloseWatchOverlay,
	useWatchOverlayOpen,
} from '@/store/sidebar.selector';
import { SidebarFooter } from './SidebarFooter';
import { SidebarGroup } from './SidebarGroup';

/**
 * Overlay sidebar drawer rendered below the Navbar on Video and Tweet watch pages
 * matching the expanded desktop sidebar width without shifting layout or overlapping Navbar.
 */
export function WatchOverlaySidebar() {
	const open = useWatchOverlayOpen();
	const close = useCloseWatchOverlay();
	const navigation = useNavigation();
	const location = useLocation();
	const reduceMotion = useReducedMotion();

	useEffect(() => {
		close();
	}, [location.pathname, location.search, close]);

	useEffect(() => {
		if (!open) return;

		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				close();
			}
		};

		window.addEventListener('keydown', handleKeyDown);
		return () => window.removeEventListener('keydown', handleKeyDown);
	}, [open, close]);

	return (
		<AnimatePresence>
			{open && (
				<>
					<motion.div
						aria-hidden="true"
						initial={{ opacity: 0 }}
						animate={{ opacity: 1 }}
						exit={{ opacity: 0 }}
						transition={reduceMotion ? { duration: 0 } : { duration: 0.16 }}
						onClick={close}
						className="fixed inset-x-0 top-[calc(4rem+env(safe-area-inset-top))] bottom-0 z-[55] bg-black/50"
					/>
					<motion.aside
						aria-label="Watch navigation"
						initial={reduceMotion ? false : { x: -SIDEBAR_WIDTH }}
						animate={{ x: 0 }}
						exit={reduceMotion ? { opacity: 0 } : { x: -SIDEBAR_WIDTH }}
						transition={
							reduceMotion
								? { duration: 0 }
								: { duration: 0.2, ease: [0.22, 1, 0.36, 1] }
						}
						style={{ width: SIDEBAR_WIDTH }}
						className="fixed top-[calc(4rem+env(safe-area-inset-top))] bottom-0 left-0 z-[55] flex flex-col border-r border-[var(--sidebar-border)] bg-[var(--sidebar)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] text-[var(--sidebar-foreground)] shadow-none"
					>
						<div className="flex-1 overflow-y-auto overflow-x-hidden py-2 scrollbar">
							{navigation.map((section) => (
								<SidebarGroup
									key={section.id}
									section={section}
									collapsedOverride={false}
									showSubscribedChannels
									enableHoverExpand={false}
								/>
							))}
							<SidebarFooter collapsedOverride={false} />
						</div>
					</motion.aside>
				</>
			)}
		</AnimatePresence>
	);
}
