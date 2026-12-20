import { Link } from 'react-router-dom';

import { formatDuration } from '@/lib/format-duration';
import { DEFAULT_THUMBNAIL_URL, getThumbnailSrc } from '@/lib/media-fallback';

interface VideoThumbnailProps {
	id: string;
	title: string;
	thumbnailUrl?: string | null;
	duration: number;
}

export function VideoThumbnail({
	id,
	title,
	thumbnailUrl,
	duration,
}: VideoThumbnailProps) {
	return (
		<Link
			to={`/watch/${id}`}
			className="video-thumbnail group relative block aspect-video overflow-hidden rounded-[4px]"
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
				className="aspect-video h-full w-full object-cover"
			/>

			<div className="video-duration absolute right-2 bottom-2 z-[2] rounded-[2px] bg-black/80 px-1.5 py-0.5 text-xs font-medium text-white">
				{formatDuration(duration)}
			</div>
		</Link>
	);
}
