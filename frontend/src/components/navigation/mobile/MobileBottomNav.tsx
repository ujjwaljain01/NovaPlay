import { useMemo } from 'react';
import { Link, useLocation, useResolvedPath } from 'react-router-dom';
import { isSidebarItemActive } from '@/components/navigation/sidebar/sidebar-active';
import { useNavigation } from '@/hooks/use-navigation';
import { cn } from '@/lib/utils';
import type { NavigationItem } from '@/types/navigation.types';
import { getMobileBottomNavItems } from './mobile-nav';

function MobileBottomNavItem({ item }: { item: NavigationItem }) {
	const { pathname } = useLocation();
	const href = item.href ?? '/';
	const resolved = useResolvedPath(href);
	const isActive = isSidebarItemActive(pathname, resolved.pathname, {
		end: item.end,
		excludePaths: item.excludePaths,
	});
	const Icon = item.icon;

	return (
		<Link
			to={href}
			aria-current={isActive ? 'page' : undefined}
			data-icon-draw-trigger="true"
			className={cn(
				'group relative flex min-h-12 min-w-11 flex-1 flex-col items-center justify-center gap-0.5 rounded-[3px] px-1 py-1.5 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--ring)] motion-reduce:transition-none',
				isActive
					? 'text-[var(--foreground)]'
					: 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]',
			)}
		>
			<span
				aria-hidden="true"
				className={cn(
					'flex h-7 w-12 items-center justify-center rounded-[3px] transition-colors motion-reduce:transition-none',
					isActive
						? 'bg-[var(--accent)] text-[var(--foreground)]'
						: 'bg-transparent text-[var(--muted-foreground)] group-hover:bg-[var(--accent)]/50 group-hover:text-[var(--foreground)]',
				)}
			>
				<Icon
					size={20}
					weight={isActive ? 'fill' : 'regular'}
					data-icon-draw="true"
					aria-hidden="true"
				/>
			</span>
			<span
				className={cn(
					'max-w-full truncate text-[10px] leading-tight tracking-[-0.01em]',
					isActive
						? 'font-semibold text-[var(--foreground)]'
						: 'font-medium text-[var(--muted-foreground)] group-hover:text-[var(--foreground)]',
				)}
			>
				{item.label}
			</span>
		</Link>
	);
}

export function MobileBottomNav() {
	const navigation = useNavigation();
	const primaryItems = useMemo(
		() => getMobileBottomNavItems(navigation),
		[navigation],
	);

	return (
		<nav
			aria-label="Mobile primary navigation"
			data-slot="mobile-bottom-nav"
			className="fixed inset-x-0 bottom-0 z-50 border-t border-[var(--navbar-border)] bg-[var(--navbar)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] lg:hidden"
		>
			<div className="mx-auto flex h-16 max-w-lg items-stretch justify-around px-1">
				{primaryItems.map((item) => (
					<MobileBottomNavItem key={item.id} item={item} />
				))}
			</div>
		</nav>
	);
}
