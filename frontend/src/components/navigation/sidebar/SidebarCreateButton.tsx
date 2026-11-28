import { NavLink } from 'react-router-dom';
import { ArrowUpRightIcon, PlusIcon } from '@phosphor-icons/react';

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
			<NavLink to={href} className="block w-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
				{({ isActive }) => (
					<div
						className={cn(
							'group flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 transition-all duration-150',
							isActive
								? 'border-primary bg-primary text-primary-foreground shadow-sm'
								: 'border-primary/25 bg-primary/10 text-foreground shadow-xs hover:border-primary/60 hover:bg-primary hover:text-primary-foreground',
						)}
					>
						<div className="flex min-w-0 items-center gap-3">
							<span
								className={cn(
									'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors',
									isActive
										? 'bg-primary-foreground/20 text-primary-foreground'
										: 'bg-primary text-primary-foreground group-hover:bg-primary-foreground/20 group-hover:text-primary-foreground',
								)}
							>
								<PlusIcon size={18} weight="bold" />
							</span>

							<div className="min-w-0">
								<p className="truncate text-sm font-semibold leading-tight tracking-tight">
									{label}
								</p>
								<p
									className={cn(
										'truncate text-[11px] leading-tight transition-colors',
										isActive
											? 'text-primary-foreground/80'
											: 'text-muted-foreground group-hover:text-primary-foreground/80',
									)}
								>
									{subtitle}
								</p>
							</div>
						</div>

						<ArrowUpRightIcon
							size={16}
							weight="bold"
							className={cn(
								'shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5',
								isActive
									? 'text-primary-foreground'
									: 'text-primary group-hover:text-primary-foreground',
							)}
						/>
					</div>
				)}
			</NavLink>
		</div>
	);
}
