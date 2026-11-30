import { LoadingTransition } from '@/components/common/LoadingTransition';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/common/EmptyState';
import { VideoCameraIcon } from '@/components/icons';
import type { VideoCardData } from '@/types/video.types';
import { VideoCard } from './VideoCard';

interface VideoGridProps {
	videos: VideoCardData[];
	isLoading?: boolean;
	skeletonCount?: number;
	emptyMessage?: string;
}

export function VideoGrid({
	videos,
	isLoading = false,
	emptyMessage = 'No videos found.',
}: VideoGridProps) {
	return (
		<LoadingTransition
			isLoading={isLoading}
			size="lg"
			placement="page"
			ariaLabel="Loading videos"
			loader={
				<div
					className="grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
					aria-label="Loading videos"
					aria-busy="true"
				>
					{Array.from({ length: 8 }).map((_, index) => (
						<div key={index} className="space-y-3">
							<Skeleton className="aspect-video w-full rounded-[4px]" />
							<div className="flex gap-3">
								<Skeleton className="h-9 w-9 shrink-0 rounded-full" />
								<div className="flex-1 space-y-2">
									<Skeleton className="h-4 w-full" />
									<Skeleton className="h-3 w-2/3" />
								</div>
							</div>
						</div>
					))}
				</div>
			}
		>
			{!videos || videos.length === 0 ? (
				<EmptyState
					icon={<VideoCameraIcon size={40} />}
					title={emptyMessage}
					description="New videos will appear here as creators publish them."
					className="min-h-[300px]"
				/>
			) : (
				<div className="grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
					{videos.map((video) => (
						<VideoCard key={video._id} video={video} />
					))}
				</div>
			)}
		</LoadingTransition>
	);
}
