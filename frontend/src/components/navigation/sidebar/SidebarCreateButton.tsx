import { NavLink } from 'react-router-dom';
import { ArrowUpRightIcon, PlusIcon } from '@/components/icons';

import { cn } from '@/lib/utils';
import { ROUTES } from '@/routes/route-paths';

interface SidebarCreateButtonProps {
	href?: string;
	label?: string;
	subtitle?: string;
}

export function SidebarCreateButton({
	href = ROUTES.CREATE,
	label = 'Create',
	subtitle = 'Video or Tweet',
}: SidebarCreateButtonProps) {
	return (
		<div className="px-2.5">
			<NavLink
				to={href}
				className="block w-full rounded-[3px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
				data-icon-draw-trigger="true"
			>
				{({ isActive }) => (
					<div
						className={cn(
							'group flex w-full items-center justify-between gap-3 rounded-[3px] border px-3 py-2.5 transition-all duration-150',
							isActive
								? 'border-border bg-accent text-foreground'
								: 'border-border bg-muted/40 text-foreground hover:bg-accent',
						)}
					>
						<div className="flex min-w-0 items-center gap-3">
							<span
								className={cn(
									'flex h-8 w-8 shrink-0 items-center justify-center rounded-[3px] transition-colors',
									isActive
										? 'bg-muted text-foreground'
										: 'bg-accent text-foreground group-hover:bg-muted',
								)}
							>
								<PlusIcon size={18} weight={isActive ? 'fill' : 'regular'} data-icon-draw="true" />
							</span>

							<div className="min-w-0">
								<p className="truncate text-sm font-semibold leading-tight tracking-tight">
									{label}
								</p>
								<p
									className={cn(
										'truncate text-[11px] leading-tight transition-colors',
										isActive
											? 'text-muted-foreground'
											: 'text-muted-foreground group-hover:text-foreground',
									)}
								>
									{subtitle}
								</p>
							</div>
						</div>

						<ArrowUpRightIcon
							size={16}
							weight="regular"
							data-icon-draw="true"
							className={cn(
								'shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5',
								isActive
									? 'text-foreground'
										: 'text-foreground',
							)}
						/>
					</div>
				)}
			</NavLink>
		</div>
	);
}
