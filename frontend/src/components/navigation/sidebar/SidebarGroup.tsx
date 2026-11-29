import { useSidebarCollapsed } from '@/store/sidebar.selector';
import { useAuthStore } from '@/features/auth/auth.store';
import type { NavigationSection } from '@/types/navigation.types';
import { CollapsibleSidebarSection } from './CollapsibleSidebarSection';
import { SidebarCreateButton } from './SidebarCreateButton';
import { SidebarItem } from './SidebarItem';
import { SidebarSignInPrompt } from './SidebarSignInPrompt';
import { SidebarSubscribedChannels } from './SidebarSubscribedChannels';

interface SidebarGroupProps {
	section: NavigationSection;
	collapsedOverride?: boolean;
	showSubscribedChannels?: boolean;
	enableHoverExpand?: boolean;
}

export function SidebarGroup({
	section,
	collapsedOverride,
	showSubscribedChannels = false,
	enableHoverExpand = false,
}: SidebarGroupProps) {
	const storeCollapsed = useSidebarCollapsed();
	const collapsed = collapsedOverride ?? storeCollapsed;
	const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

	if (section.id === 'create') {
		if (collapsed) {
			return (
				<section className="py-2.5">
					<div className="space-y-0.5">
						{section.items.map((item) => (
							<SidebarItem
								key={item.id}
								item={item}
								collapsedOverride={collapsed}
							/>
						))}
					</div>
				</section>
			);
		}

		const createItem = section.items[0];
		return (
			<section className="py-2.5">
				{createItem && (
					<SidebarCreateButton
						href={createItem.href}
						label={createItem.label}
					/>
				)}
			</section>
		);
	}

	if (section.id === 'explore') {
		if (collapsed) return null;

		return (
			<CollapsibleSidebarSection
				id="sidebar-explore-items"
				title={section.title ?? 'Explore'}
				enableHoverExpand={enableHoverExpand}
			>
				<div className="space-y-0.5">
					{section.items.map((item) => (
						<SidebarItem
							key={item.id}
							item={item}
							collapsedOverride={collapsed}
						/>
					))}
				</div>
			</CollapsibleSidebarSection>
		);
	}

	if (section.id === 'you' && !isAuthenticated) {
		if (collapsed) return null;

		return (
			<section className="py-2.5">
				{section.title && (
					<div className="mb-2 px-5">
						<h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
							{section.title}
						</h2>
					</div>
				)}
				<SidebarSignInPrompt
					variant="sidebar"
					description="Sign in to view your channel, playlists, history, and Watch Later"
				/>
			</section>
		);
	}

	if (section.id === 'you' && collapsed) {
		return null;
	}

	return (
		<section className="py-2.5">
			{!collapsed && section.title && (
				<div className="mb-1.5 px-5">
					<h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
						{section.title}
					</h2>
				</div>
			)}

			<div className="space-y-0.5">
				{section.items.map((item) => (
					<SidebarItem
						key={item.id}
						item={item}
						collapsedOverride={collapsed}
					/>
				))}
			</div>

			{section.id === 'main' && !collapsed && showSubscribedChannels && (
				<SidebarSubscribedChannels enabled />
			)}

		</section>
	);
}
