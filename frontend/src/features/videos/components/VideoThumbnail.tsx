import { forwardRef, type MouseEvent } from 'react';
import { PrefetchLink } from '@/components/common/PrefetchLink';
import { formatDuration } from '@/lib/format-duration';
import { DEFAULT_THUMBNAIL_URL, getThumbnailSrc } from '@/lib/media-fallback';
import { cn } from '@/lib/utils';

interface VideoThumbnailProps {
	id: string;
	title: string;
	thumbnailUrl?: string | null;
	duration: number;
	compact?: boolean;
	className?: string;
	onNavigate?: (event: MouseEvent<HTMLAnchorElement>) => void;
}

export const VideoThumbnail = forwardRef<HTMLAnchorElement, VideoThumbnailProps>(
	function VideoThumbnail(
		{
			id,
			title,
			thumbnailUrl,
			duration,
			compact = false,
			className,
			onNavigate,
		},
		ref,
	) {
		return (
			<PrefetchLink
				ref={ref}
				to={`/watch/${id}`}
				onClick={onNavigate}
				className={cn(
					'video-thumbnail relative block aspect-video w-full overflow-hidden rounded-[4px] bg-[var(--muted)] ring-1 ring-inset ring-black/[0.06] transition-[box-shadow,opacity] duration-200 dark:ring-white/[0.08]',
					className,
				)}
			>
				<img
					src={getThumbnailSrc(thumbnailUrl)}
					alt={title}
					loading="lazy"
					onError={(e) => {
						if (e.currentTarget.src !== DEFAULT_THUMBNAIL_URL) {
							e.currentTarget.src = DEFAULT_THUMBNAIL_URL;
						}
					}}
					className="h-full w-full object-cover transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
				/>

				<div
					className={cn(
						'video-duration tabular-numerics absolute z-[2] rounded-[2px] bg-black/82 font-semibold tracking-wide text-white backdrop-blur-[2px] transition-opacity duration-200',
						compact
							? 'right-1.5 bottom-1.5 px-1.5 py-0.5 text-[10px]'
							: 'right-2 bottom-2 px-1.5 py-0.5 text-[11px]',
					)}
				>
					{formatDuration(duration)}
				</div>
			</PrefetchLink>
		);
	},
);
