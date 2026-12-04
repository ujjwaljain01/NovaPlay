import { FeedSectionHeader } from '@/components/common/FeedSectionHeader';
import { CONTENT_GRID_CLASSES } from '@/constants/content-grid';
import type { VideoCardData } from '@/types/video.types';
import { VideoCard } from './VideoCard';

interface VideoSectionProps {
	title: string;
	videos: VideoCardData[];
	viewAllHref?: string;
	icon?: React.ReactNode;
}

export function VideoSection({
	title,
	videos,
	viewAllHref,
	icon,
}: VideoSectionProps) {
	if (!videos || videos.length === 0) return null;

	return (
		<section className="space-y-4">
			<FeedSectionHeader
				title={title}
				icon={icon ? <span className="shrink-0 text-foreground">{icon}</span> : undefined}
				viewAllHref={viewAllHref}
			/>

			<div className={CONTENT_GRID_CLASSES.VIDEO}>
				{videos.map((video) => (
					<VideoCard key={video._id} video={video} variant="home" />
				))}
			</div>
		</section>
	);
}
