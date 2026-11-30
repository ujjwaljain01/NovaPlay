import { cn } from '@/lib/utils';

interface WarningDotBadgeProps {
	label?: string;
	title?: string;
	className?: string;
}

/**
 * Blinking amber indicator dot used to guide users toward incomplete profile media actions.
 */
export function WarningDotBadge({
	label = 'Action required',
	title,
	className,
}: WarningDotBadgeProps) {
	return (
		<span
			role="status"
			aria-label={label}
			title={title ?? label}
			className={cn('relative inline-flex h-3 w-3 shrink-0', className)}
		>
			<span className="absolute inline-flex h-full w-full animate-ping rounded-[3px] bg-[var(--warning)] opacity-75" />
			<span className="relative inline-flex h-3 w-3 rounded-[3px] bg-[var(--warning)]" />
		</span>
	);
}
