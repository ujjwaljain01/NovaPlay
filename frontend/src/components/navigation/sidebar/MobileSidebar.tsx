import { useEffect, useMemo, type MouseEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { getMobileDrawerSections } from '@/components/navigation/mobile';
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from '@/components/ui/sheet';
import {
	useCloseSidebar,
	useSidebarMobileOpen,
} from '@/store/sidebar.selector';
import { useNavigation } from '@/hooks/use-navigation';
import { SidebarGroup } from './SidebarGroup';
import { SidebarFooter } from './SidebarFooter';

export function MobileSidebar() {
	const open = useSidebarMobileOpen();
	const close = useCloseSidebar();
	const navigation = useNavigation();
	const location = useLocation();

	const secondarySections = useMemo(
		() => getMobileDrawerSections(navigation),
		[navigation],
	);

	useEffect(() => {
		close();
	}, [location.pathname, location.search, close]);

	const handleNavigationClick = (event: MouseEvent<HTMLDivElement>) => {
		if (
			event.target instanceof Element &&
			event.target.closest('a[href]')
		) {
			close();
		}
	};

	return (
		<Sheet
			open={open}
			onOpenChange={(value) => {
				if (!value) close();
			}}
		>
			{open ? (
				<SheetContent
					id="mobile-navigation-drawer"
					side="left"
					onClick={handleNavigationClick}
					className="z-[100] w-[min(280px,85vw)] gap-0 border-r border-[var(--sidebar-border)] bg-[var(--sidebar)] p-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] text-[var(--sidebar-foreground)] touch-manipulation motion-reduce:[&_*]:transition-none [&_a]:rounded-[3px] [&_a]:touch-manipulation [&_a:focus-visible]:ring-0 [&_a:focus-visible]:outline-2 [&_a:focus-visible]:-outline-offset-2 [&_a:focus-visible]:outline-[var(--ring)] [&_button]:touch-manipulation [&_button:focus-visible]:ring-0 [&_button:focus-visible]:outline-2 [&_button:focus-visible]:-outline-offset-2 [&_button:focus-visible]:outline-[var(--ring)]"
				>
					<SheetHeader className="border-b border-[var(--sidebar-border)] px-5 py-3.5 pr-15">
						<SheetTitle className="text-base font-bold tracking-tight text-[var(--sidebar-foreground)]">
							Menu
						</SheetTitle>
						<SheetDescription className="sr-only">
							Library, explore categories, subscribed channels, and app settings
						</SheetDescription>
					</SheetHeader>
					<div className="flex min-h-0 flex-1 flex-col">
						<div className="flex-1 overflow-y-auto overscroll-contain pt-2 pb-4 scrollbar">
							{secondarySections.map((section) => (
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
					</div>
				</SheetContent>
			) : null}
		</Sheet>
	);
}
