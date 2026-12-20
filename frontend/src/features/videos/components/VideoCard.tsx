import type { VideoCardData } from '@/types/video.types';
import { VideoThumbnail } from './VideoThumbnail';
import { VideoMetadata } from './VideoMetadata';
import { VideoMenu } from './VideoMenu';
import { PrefetchLink } from '@/components/common/PrefetchLink';
import { cn } from '@/lib/utils';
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
		const ownerObj =
			typeof video.owner === 'object' && video.owner !== null
				? video.owner
				: null;
		const fullName = ownerObj?.fullName || 'Nova Creator';
		const username = ownerObj?.username || 'creator';

		return (
			<article className="group grid grid-cols-[minmax(0,55fr)_minmax(0,45fr)] items-stretch gap-3 rounded-[4px] border border-border/50 bg-card/40 p-1.5 transition-colors duration-200 hover:border-border hover:bg-[var(--video-card-hover)] sm:gap-3.5 sm:p-2">
				<VideoThumbnail
					id={video._id}
					title={video.title}
					thumbnailUrl={video.thumbnailUrl}
					duration={video.duration}
					compact
				/>

				<div className="flex min-w-0 flex-col py-0.5">
					<div className="flex items-start justify-between gap-1">
						<PrefetchLink
							to={`/watch/${video._id}`}
							title={video.title}
							className="line-clamp-2 min-w-0 flex-1 text-[13px] leading-[1.35] font-medium wrap-break-word text-foreground transition-colors hover:text-foreground/85 sm:text-[14px]"
						>
							{video.title}
						</PrefetchLink>

						<VideoMenu
							videoId={video._id}
							title={video.title}
							thumbnail={video.thumbnailUrl ?? ''}
							duration={video.duration}
							ownerName={fullName}
							triggerClassName="-mr-1 -mt-0.5 h-7 w-7 shrink-0"
						/>
					</div>

					<div className="min-w-0 space-y-0.5">
						<PrefetchLink
							to={`/channel/${username}`}
							onClick={(e) => e.stopPropagation()}
							className="block truncate text-[12px] font-medium text-muted-foreground transition-colors hover:text-foreground"
						>
							{fullName}
						</PrefetchLink>
						<p className="tabular-numerics truncate text-[12px] leading-snug text-muted-foreground">
							{formatViews(video.views)} •{' '}
							<span className="timestamp-text text-[11px]">
								{formatUploadTime(video.createdAt)}
							</span>
						</p>
					</div>
				</div>
			</article>
		);
	}

	return (
		<article
			className={cn(
				'video-card group flex flex-col rounded-[4px] border p-2.5 transition-colors duration-200 hover:bg-[var(--video-card-hover)]',
				variant === 'home'
					? 'border-border/55 bg-card/40 hover:border-border'
					: 'border-transparent hover:border-border/60',
			)}
		>
			<VideoThumbnail
				id={video._id}
				title={video.title}
				thumbnailUrl={video.thumbnailUrl}
				duration={video.duration}
			/>

			<div className="mt-3 flex items-start justify-between gap-1.5 pt-1.5">
				<VideoMetadata
					id={video._id}
					title={video.title}
					owner={video.owner}
					views={video.views}
					createdAt={video.createdAt}
				/>

				<VideoMenu
					videoId={video._id}
					title={video.title}
					thumbnail={video.thumbnailUrl ?? ''}
					duration={video.duration}
					ownerName={
						typeof video.owner === 'object' && video.owner !== null
							? video.owner.fullName
							: undefined
					}
					triggerClassName="-mr-1 -mt-0.5 shrink-0"
				/>
			</div>
		</article>
	);
}
