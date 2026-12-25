import { Suspense, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Toaster } from 'sonner';
import { LogoLoader } from '@/components/common/LogoLoader';
import { OfflineBanner } from '@/components/common/OfflineBanner';
import { CardExpandOverlay } from '@/components/motion/CardExpandOverlay';
import { MobileBottomNav } from '@/components/navigation/mobile';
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
	const { pathname, search } = useLocation();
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
		}
		closeMobileSidebar();
	}, [isMobile, isWatchPage, pathname, search, closeWatchOverlay, closeMobileSidebar]);

	const showCompletionBanner = shouldShowProfileCompletionBanner({
		isAuthenticated,
		user,
		dismissed: bannerDismissed,
	});

	return (
		<div className="flex min-h-screen flex-col bg-background">
			<TooltipProvider>
				<a
					href="#main-content"
					className="sr-only focus:not-sr-only focus:fixed focus:top-[max(0.75rem,env(safe-area-inset-top))] focus:left-[max(0.75rem,env(safe-area-inset-left))] focus:z-[120] focus:rounded-[3px] focus:bg-[var(--popover)] focus:px-3.5 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--foreground)] focus:outline-2 focus:outline-[var(--ring)]"
				>
					Skip to main content
				</a>
				<Navbar />
				<div className="flex min-w-0 flex-1">
					<Sidebar />

					<main
						id="main-content"
						tabIndex={-1}
						data-modal-stage-surface=""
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
						className="min-w-0 flex-1 overflow-x-clip pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pb-[calc(var(--mobile-bottom-nav-height)+env(safe-area-inset-bottom))] outline-none lg:pl-0 lg:pr-0 lg:pb-0"
					>
						<OfflineBanner />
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
				<MobileBottomNav />
				<CardExpandOverlay />
				<FeedbackModal />
				<Toaster
					position="bottom-right"
					closeButton
					offset={
						isMobile
							? {
									bottom: 'calc(var(--mobile-bottom-nav-height) + env(safe-area-inset-bottom) + 0.75rem)',
									left: 'max(1rem, env(safe-area-inset-left))',
									right: 'max(1rem, env(safe-area-inset-right))',
								}
							: undefined
					}
					mobileOffset={{
						bottom: 'calc(var(--mobile-bottom-nav-height) + env(safe-area-inset-bottom) + 0.75rem)',
						left: 'max(1rem, env(safe-area-inset-left))',
						right: 'max(1rem, env(safe-area-inset-right))',
					}}
					toastOptions={{ className: 'toast-surface' }}
				/>
			</TooltipProvider>
		</div>
	);
}
