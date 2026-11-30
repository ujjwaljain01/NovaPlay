import { Link } from 'react-router-dom';
import { formatDuration } from '@/lib/format-duration';

interface VideoThumbnailProps {
	id: string;
	title: string;
	thumbnail: string;
	duration: number;
}

export function VideoThumbnail({
	id,
	title,
	thumbnail,
	duration,
}: VideoThumbnailProps) {
	return (
		<Link
			to={`/watch/${id}`}
			className="video-thumbnail group relative block aspect-video overflow-hidden rounded-[4px] border border-transparent bg-muted transition-colors duration-200 hover:border-border"
		>
			<img
				src={thumbnail || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800&auto=format&fit=crop&q=60'}
				alt={title}
				loading="lazy"
				className="h-full w-full object-cover"
			/>

			<div className="video-duration absolute right-2 bottom-2 z-[2] rounded-[2px] bg-black/85 px-2 py-0.5 text-[11px] font-semibold tracking-wider text-white">
				{formatDuration(duration)}
			</div>
		</Link>
	);
}
