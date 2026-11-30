import type { VideoCardData } from '@/types/video.types';
import { VideoThumbnail } from './VideoThumbnail';
import { VideoMetadata } from './VideoMetadata';
import { VideoMenu } from './VideoMenu';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { formatDuration } from '@/lib/format-duration';
import { formatViews } from '@/lib/format-views';
import { formatUploadTime } from '@/lib/format-upload-time';

interface VideoCardProps {
	video: VideoCardData;
	layout?: 'vertical' | 'horizontal';
	variant?: 'default' | 'home';
}

export function VideoCard({
	video,
	layout = 'vertical',
	variant = 'default',
}: VideoCardProps) {
	if (layout === 'horizontal') {
		const ownerObj = typeof video.owner === 'object' && video.owner !== null ? video.owner : null;
		const fullName = ownerObj?.fullName || 'Nova Creator';

		return (
			<div className="group surface-hover grid grid-cols-[minmax(0,65fr)_minmax(0,35fr)] items-start gap-3 overflow-hidden rounded-sm p-1.5">
				<Link
					to={`/watch/${video._id}`}
					className="video-thumbnail relative aspect-video w-full overflow-hidden rounded-sm bg-muted"
				>
					<img
						src={video.thumbnail || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800&auto=format&fit=crop&q=60'}
						alt={video.title}
						className="h-full w-full object-cover"
						loading="lazy"
					/>
					<div className="video-duration absolute right-1.5 bottom-1.5 z-2 rounded-xs bg-black/85 px-1.5 py-0.5 text-[11px] font-semibold text-white">
						{formatDuration(video.duration)}
					</div>
				</Link>

				<div className="flex min-w-0 flex-col justify-start pt-0.5">
					<Link
						to={`/watch/${video._id}`}
						title={video.title}
						className="card-title wrap-break-word text-foreground transition-colors hover:text-foreground"
					>
						{video.title}
					</Link>
					<p className="metadata-text mt-1.5 truncate">
						{fullName}
					</p>
					<p className="tabular-numerics mt-0.5 truncate text-[13px] leading-snug text-muted-foreground">
						{formatViews(video.views)} •{' '}
						<span className="timestamp-text">
							{formatUploadTime(video.createdAt)}
						</span>
					</p>
				</div>
			</div>
		);
	}

	return (
		<article
			className={cn(
				'video-card group surface-hover flex flex-col rounded-sm',
				variant === 'home' && 'video-card-home-outline',
			)}
		>
			<VideoThumbnail
				id={video._id}
				title={video.title}
				thumbnail={video.thumbnail}
				duration={video.duration}
			/>

			<div className="flex items-start justify-between gap-1">
				<VideoMetadata
					id={video._id}
					title={video.title}
					owner={video.owner}
					views={video.views}
					createdAt={video.createdAt}
				/>

				<div className="mt-2.5">
					<VideoMenu videoId={video._id} />
				</div>
			</div>
		</article>
	);
}
