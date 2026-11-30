import { Suspense, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Toaster } from 'sonner';
import { LogoLoader } from '@/components/common/LogoLoader';
import { Navbar } from '@/components/navigation/navbar';
import { ProfileCompletionBanner } from '@/components/navigation/ProfileCompletionBanner';
import { Sidebar } from '@/components/navigation/sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useAuthStore } from '@/features/auth/auth.store';
import { FeedbackModal } from '@/features/feedback';
import { useIsMobile } from '@/hooks/useIsMobile';
import { useIsWatchPage } from '@/hooks/useIsWatchPage';
import { useSidebarShortcut } from '@/hooks/useSidebarShortcut';
import { shouldShowProfileCompletionBanner } from '@/lib/media-fallback';
import {
	useCloseSidebar,
	useCloseWatchOverlay,
	useSidebarCollapsed,
	useWatchOverlayOpen,
} from '@/store/sidebar.selector';

export default function AppLayout() {
	useSidebarShortcut();
	const { pathname } = useLocation();
	const isMobile = useIsMobile();
	const isWatchPage = useIsWatchPage();
	const collapsed = useSidebarCollapsed();
	const watchOverlayOpen = useWatchOverlayOpen();
	const closeMobileSidebar = useCloseSidebar();
	const closeWatchOverlay = useCloseWatchOverlay();
	const { user, isAuthenticated } = useAuthStore();
	const [bannerDismissed, setBannerDismissed] = useState(false);

	useEffect(() => {
		if (isWatchPage) {
			closeWatchOverlay();
			closeMobileSidebar();
		}
	}, [isWatchPage, pathname, closeWatchOverlay, closeMobileSidebar]);

	const showCompletionBanner = shouldShowProfileCompletionBanner({
		isAuthenticated,
		user,
		dismissed: bannerDismissed,
	});

	return (
		<div className="flex min-h-screen flex-col bg-background">
			<TooltipProvider>
				<Navbar />
				<div className="flex min-w-0 flex-1">
					<Sidebar />

					<main
						data-sidebar-state={
							isWatchPage
								? watchOverlayOpen
									? 'overlay'
									: 'hidden'
								: isMobile
									? 'drawer'
									: collapsed
										? 'collapsed'
										: 'expanded'
						}
						className="min-w-0 flex-1 overflow-x-clip"
					>
						{showCompletionBanner && user && (
							<ProfileCompletionBanner
								username={user.username}
								hasAvatar={Boolean(user.avatar?.trim())}
								hasCoverImage={Boolean(user.coverImage?.trim())}
								onDismiss={() => setBannerDismissed(true)}
							/>
						)}
						<Suspense
							fallback={<LogoLoader size="lg" placement="page" />}
						>
							<Outlet />
						</Suspense>
					</main>
				</div>
				<FeedbackModal />
				<Toaster
					position="bottom-right"
					closeButton
					toastOptions={{ className: 'toast-surface' }}
				/>
			</TooltipProvider>
		</div>
	);
}
