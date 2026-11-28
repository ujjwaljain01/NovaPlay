import { Separator } from '@/components/ui/separator';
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
	showSeparator?: boolean;
	enableHoverExpand?: boolean;
}

export function SidebarGroup({
	section,
	collapsedOverride,
	showSubscribedChannels = false,
	showSeparator = true,
	enableHoverExpand = false,
}: SidebarGroupProps) {
	const storeCollapsed = useSidebarCollapsed();
	const collapsed = collapsedOverride ?? storeCollapsed;
	const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

	if (section.id === 'create') {
		if (collapsed) {
			return (
				<section className="py-2">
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
			<section className="py-2">
				{createItem && (
					<SidebarCreateButton
						href={createItem.href}
						label={createItem.label}
					/>
				)}
				{showSeparator && (
					<div className="mt-3 px-3">
						<Separator />
					</div>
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
				showSeparator={showSeparator}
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
			<section className="py-2">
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
				{showSeparator && (
					<div className="mt-3 px-3">
						<Separator />
					</div>
				)}
			</section>
		);
	}

	if (section.id === 'you' && collapsed) {
		return null;
	}

	return (
		<section className="py-2">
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

			{!collapsed && showSeparator && (
				<div className="mt-3 px-3">
					<Separator />
				</div>
			)}
		</section>
	);
}
