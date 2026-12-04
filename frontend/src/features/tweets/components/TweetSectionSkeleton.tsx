import { Skeleton } from '@/components/ui/skeleton';
import { CONTENT_GRID_CLASSES } from '@/constants/content-grid';
import { TweetCardSkeleton } from './TweetCardSkeleton';

interface TweetSectionSkeletonProps {
	count?: number;
}

export function TweetSectionSkeleton({ count = 3 }: TweetSectionSkeletonProps) {
	return (
		<div className="space-y-4">
			<div className="flex items-center justify-between">
				<div className="flex items-center gap-2.5">
					<Skeleton className="h-8 w-8 rounded-[3px]" />
					<Skeleton className="h-7 w-44 rounded-[3px]" />
				</div>
				<Skeleton className="h-4 w-28 rounded" />
			</div>

			<div className={CONTENT_GRID_CLASSES.TWEET}>
				{Array.from({ length: count }).map((_, i) => (
					<TweetCardSkeleton key={i} />
				))}
			</div>
		</div>
	);
}
