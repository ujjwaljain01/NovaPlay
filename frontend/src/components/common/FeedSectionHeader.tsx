import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CaretRightIcon } from '@/components/icons';

interface FeedSectionHeaderProps {
	title: string;
	icon?: ReactNode;
	viewAllHref?: string;
	viewAllLabel?: string;
}

/** Shared header row and action link for HomeFeed video and tweet sections. */
export function FeedSectionHeader({
	title,
	icon,
	viewAllHref,
	viewAllLabel = 'View all',
}: FeedSectionHeaderProps) {
	return (
		<div className="flex items-center justify-between gap-4">
			<div className="flex min-w-0 items-center gap-2.5">
				{icon}
				<h2 className="section-title truncate text-foreground">
					{title}
				</h2>
			</div>

			{viewAllHref && (
				<Link
					to={viewAllHref}
					className="group -mr-2 inline-flex min-h-9 shrink-0 items-center gap-1 rounded-[3px] px-2 py-1 text-xs font-semibold text-foreground transition-colors duration-200 hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 sm:min-h-8"
				>
					<span>{viewAllLabel}</span>
					<CaretRightIcon
						size={14}
						className="transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
					/>
				</Link>
			)}
		</div>
	);
}
