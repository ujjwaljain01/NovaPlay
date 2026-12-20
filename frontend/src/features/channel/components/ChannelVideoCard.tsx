import { HeartIcon } from '@/components/icons';
import { VideoCard } from '@/features/videos/components/VideoCard';
import type { ChannelVideo } from '../types/channel.schemas';

interface ChannelVideoCardProps {
	video: ChannelVideo;
}

export function ChannelVideoCard({ video }: ChannelVideoCardProps) {
	return (
		<div className="relative flex flex-col">
			<VideoCard
				video={{
					_id: video._id,
					title: video.title,
					thumbnailUrl: video.thumbnailUrl ?? null,
					duration: video.duration,
					views: video.views,
					createdAt: video.createdAt,
					owner: video.owner,
				}}
			/>

			<div className="mt-1 flex items-center gap-1.5 px-2.5 text-xs text-[var(--muted-foreground)]">
				<HeartIcon size={14} />
				<span>
					{video.likeCount} {video.likeCount === 1 ? 'like' : 'likes'}
				</span>
			</div>
		</div>
	);
}
