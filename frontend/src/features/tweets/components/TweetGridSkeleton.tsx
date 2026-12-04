import { CONTENT_GRID_CLASSES } from '@/constants/content-grid';
import { TweetCardSkeleton } from './TweetCardSkeleton';

export interface TweetGridSkeletonProps {
	count?: number;
	columns?: 2 | 3;
	ariaLabel?: string;
}

/**
 * Multi-column tweet grid skeleton matching TweetFeed (3-col) or ChannelTweetsPanel (2-col).
 */
export function TweetGridSkeleton({
	count = 6,
	columns = 3,
	ariaLabel = 'Loading tweets',
}: TweetGridSkeletonProps) {
	const gridClass =
		columns === 2
			? CONTENT_GRID_CLASSES.CHANNEL_TWEETS
			: CONTENT_GRID_CLASSES.TWEET;

	return (
		<div role="status" aria-busy="true" aria-label={ariaLabel}>
			<span className="sr-only">{ariaLabel}</span>
			<div aria-hidden="true" className={gridClass}>
				{Array.from({ length: count }).map((_, index) => (
					<TweetCardSkeleton key={index} />
				))}
			</div>
		</div>
	);
}
