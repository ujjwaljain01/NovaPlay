import { Skeleton } from '@/components/ui/skeleton';
import { CONTENT_GRID_CLASSES } from '@/constants/content-grid';
import { VideoCardSkeleton } from './VideoCardSkeleton';

interface VideoSectionSkeletonProps {
	count?: number;
}

export function VideoSectionSkeleton({ count = 3 }: VideoSectionSkeletonProps) {
	return (
		<div className="space-y-4">
			<div className="flex items-center justify-between">
				<Skeleton className="h-7 w-48 rounded-[3px]" />
				<Skeleton className="h-4 w-16 rounded" />
			</div>

			<div className={CONTENT_GRID_CLASSES.VIDEO}>
				{Array.from({ length: count }).map((_, i) => (
					<VideoCardSkeleton key={i} />
				))}
			</div>
		</div>
	);
}
