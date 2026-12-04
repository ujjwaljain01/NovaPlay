import { GlobeIcon, LockIcon } from '@/components/icons';
import { cn } from '@/lib/utils';
import type { PlaylistVisibility } from '../types/playlist.schemas';

interface PlaylistVisibilityBadgeProps {
	visibility: PlaylistVisibility;
	compact?: boolean;
	className?: string;
}

export function PlaylistVisibilityBadge({
	visibility,
	compact = false,
	className,
}: PlaylistVisibilityBadgeProps) {
	const isPublic = visibility === 'public';

	return (
		<span
			data-visibility={visibility}
			className={cn(
				'inline-flex items-center gap-1 rounded-[3px] border text-[11px] font-medium leading-none',
				compact ? 'px-1.5 py-0.5' : 'px-2 py-1',
				isPublic
					? 'border-[var(--success)]/35 bg-[var(--success)]/12 text-[var(--foreground)]'
					: 'border-[var(--border)] bg-[var(--secondary)] text-[var(--muted-foreground)]',
				className,
			)}
		>
			{isPublic ? (
				<GlobeIcon
					size={14}
					className="shrink-0 text-[var(--success)]"
					aria-hidden="true"
				/>
			) : (
				<LockIcon
					size={14}
					className="shrink-0 text-[var(--muted-foreground)]"
					aria-hidden="true"
				/>
			)}
			<span>{isPublic ? 'Public' : 'Private'}</span>
		</span>
	);
}
