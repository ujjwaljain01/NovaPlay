import { CONTENT_GRID_CLASSES } from '@/constants/content-grid';
import { TweetCardSkeleton } from '@/features/tweets/components/TweetCardSkeleton';
import { VideoCardSkeleton } from '@/features/videos/components/VideoCardSkeleton';

export interface SubscriptionsSkeletonProps {
	count?: number;
}

/**
 * Mixed video and tweet 3-column grid skeleton matching SubscriptionsPage.
 */
export function SubscriptionsSkeleton({ count = 6 }: SubscriptionsSkeletonProps) {
	return (
		<div role="status" aria-busy="true" aria-label="Loading subscriptions">
			<span className="sr-only">Loading subscriptions</span>
			<div aria-hidden="true" className={CONTENT_GRID_CLASSES.VIDEO}>
				{Array.from({ length: count }).map((_, index) =>
					index % 3 === 2 ? (
						<TweetCardSkeleton key={index} />
					) : (
						<VideoCardSkeleton key={index} />
					),
				)}
			</div>
		</div>
	);
}
