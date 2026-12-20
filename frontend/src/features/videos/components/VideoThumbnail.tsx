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
}

export function VideoThumbnail({
	id,
	title,
	thumbnailUrl,
	duration,
	compact = false,
	className,
}: VideoThumbnailProps) {
	return (
		<PrefetchLink
			to={`/watch/${id}`}
			className={cn(
				'video-thumbnail relative block aspect-video w-full overflow-hidden rounded-[4px] border border-border/60 bg-muted transition-colors duration-200 group-hover:border-border',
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
				className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
			/>

			<div
				className={cn(
					'video-duration tabular-numerics absolute z-[2] rounded-[2px] bg-black/85 font-semibold tracking-wider text-white',
					compact
						? 'right-1.5 bottom-1.5 px-1.5 py-0.5 text-[11px]'
						: 'right-2 bottom-2 px-2 py-0.5 text-[11px]',
				)}
			>
				{formatDuration(duration)}
			</div>
		</PrefetchLink>
	);
}
