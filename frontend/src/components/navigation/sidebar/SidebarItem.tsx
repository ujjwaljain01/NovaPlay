import { memo, type ReactNode } from 'react';
import { Link, useLocation, useResolvedPath } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useSidebarCollapsed } from '@/store/sidebar.selector';
import type { NavigationAction, NavigationItem } from '@/types/navigation.types';
import { isSidebarItemActive } from './sidebar-active';

interface SidebarItemProps {
	item: NavigationItem;
	collapsedOverride?: boolean;
	onAction?: (action: NavigationAction) => void;
}

const PRIMARY_ITEM_IDS = [
	'home',
	'videos',
	'tweets',
	'subscriptions',
	'create',
];

export const SidebarItem = memo(function SidebarItem({
	item,
	collapsedOverride,
	onAction,
}: SidebarItemProps) {
	const storeCollapsed = useSidebarCollapsed();
	const collapsed = collapsedOverride ?? storeCollapsed;
	const Icon = item.icon;
	const isPrimary = PRIMARY_ITEM_IDS.includes(item.id);

	if (collapsed && !isPrimary) {
		return null;
	}

	const renderContent = (isActive: boolean) => (
		<div
			className={cn(
				'group relative rounded-[3px] transition-colors duration-150',
				isActive
					? collapsed
						? 'bg-transparent text-foreground'
						: 'bg-accent text-foreground'
					: 'text-foreground hover:bg-accent/60',
				item.disabled && 'pointer-events-none opacity-50',
				collapsed
					? 'mx-1.5 my-1 flex flex-col items-center justify-center gap-1 px-1 py-2.5'
					: 'mx-2.5 my-0.5 flex min-h-11 items-center justify-between gap-3 px-3 py-2 lg:min-h-0',
			)}
		>
			<div
				className={cn(
					'flex min-w-0 items-center',
					collapsed ? 'flex-col gap-1' : 'gap-3',
				)}
			>
				<Icon
					size={20}
					data-icon-draw="true"
					weight={isActive ? 'fill' : 'regular'}
					className={cn(
						'shrink-0 transition-colors',
						isActive
							? 'text-foreground'
							: 'text-muted-foreground group-hover:text-foreground',
					)}
				/>

				<span
					className={cn(
						'truncate font-semibold tracking-tight',
						isActive ? 'text-foreground' : 'text-foreground',
						collapsed
							? 'max-w-full text-center text-[10px] leading-tight'
							: 'text-sm',
					)}
				>
					{item.label}
				</span>
			</div>

			{!collapsed && item.badge && (
				<span
					className={cn(
						'shrink-0 rounded-[3px] px-2 py-0.5 text-[11px] font-semibold',
						isActive
							? 'bg-muted text-foreground'
							: 'bg-muted text-muted-foreground',
					)}
				>
					{item.badge}
				</span>
			)}
		</div>
	);

	if (item.action || !item.href) {
		return (
			<button
				type="button"
				data-icon-draw-trigger="true"
				disabled={item.disabled}
				onClick={() => {
					if (item.action) {
						onAction?.(item.action);
					}
				}}
				className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-[3px]"
			>
				{renderContent(false)}
			</button>
		);
	}

	return (
		<SidebarNavLink
			href={item.href}
			end={item.end}
			excludePaths={item.excludePaths}
			renderContent={renderContent}
		/>
	);
});

interface SidebarNavLinkProps {
	href: string;
	end?: boolean;
	excludePaths?: readonly string[];
	renderContent: (isActive: boolean) => ReactNode;
}

function SidebarNavLink({
	href,
	end,
	excludePaths,
	renderContent,
}: SidebarNavLinkProps) {
	const { pathname } = useLocation();
	const resolved = useResolvedPath(href);
	const isActive = isSidebarItemActive(pathname, resolved.pathname, {
		end,
		excludePaths,
	});

	return (
		<Link
			to={href}
			aria-current={isActive ? 'page' : undefined}
			className="block"
			data-icon-draw-trigger="true"
		>
			{renderContent(isActive)}
		</Link>
	);
}
