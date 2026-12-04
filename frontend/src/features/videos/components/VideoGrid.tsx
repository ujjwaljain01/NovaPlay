import { LoadingTransition } from '@/components/common/LoadingTransition';
import { EmptyState } from '@/components/common/EmptyState';
import { VideoCameraIcon } from '@/components/icons';
import { CONTENT_GRID_CLASSES } from '@/constants/content-grid';
import type { VideoCardData } from '@/types/video.types';
import { VideoCard } from './VideoCard';
import { VideoGridSkeleton } from './VideoGridSkeleton';

interface VideoGridProps {
	videos: VideoCardData[];
	isLoading?: boolean;
	skeletonCount?: number;
	emptyMessage?: string;
}

export function VideoGrid({
	videos,
	isLoading = false,
	skeletonCount = 6,
	emptyMessage = 'No videos found.',
}: VideoGridProps) {
	return (
		<LoadingTransition
			isLoading={isLoading}
			size="lg"
			placement="page"
			ariaLabel="Loading videos"
			loader={<VideoGridSkeleton count={skeletonCount} ariaLabel="Loading videos" />}
		>
			{!videos || videos.length === 0 ? (
				<EmptyState
					icon={<VideoCameraIcon size={40} />}
					title={emptyMessage}
					description="New videos will appear here as creators publish them."
					className="min-h-[300px]"
				/>
			) : (
				<div className={CONTENT_GRID_CLASSES.VIDEO}>
					{videos.map((video) => (
						<VideoCard key={video._id} video={video} />
					))}
				</div>
			)}
		</LoadingTransition>
	);
}
