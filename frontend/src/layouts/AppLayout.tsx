import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Navbar } from '@/components/navigation/navbar';
import { ProfileCompletionBanner } from '@/components/navigation/ProfileCompletionBanner';
import { Sidebar } from '@/components/navigation/sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useAuthStore } from '@/features/auth/auth.store';
import { FeedbackModal } from '@/features/feedback';
import { useIsMobile } from '@/hooks/useIsMobile';
import { useSidebarShortcut } from '@/hooks/useSidebarShortcut';
import { shouldShowProfileCompletionBanner } from '@/lib/media-fallback';
import { useSidebarCollapsed } from '@/store/sidebar.selector';

export default function AppLayout() {
	useSidebarShortcut();
	const isMobile = useIsMobile();
	const collapsed = useSidebarCollapsed();
	const { user, isAuthenticated } = useAuthStore();
	const [bannerDismissed, setBannerDismissed] = useState(false);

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
							isMobile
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
						<Outlet />
					</main>
				</div>
				<FeedbackModal />
			</TooltipProvider>
		</div>
	);
}
