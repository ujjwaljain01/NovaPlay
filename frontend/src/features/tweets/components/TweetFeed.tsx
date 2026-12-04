import { LoadingTransition } from '@/components/common/LoadingTransition';
import { CONTENT_GRID_CLASSES } from '@/constants/content-grid';
import type { Tweet } from '../types/tweet.types';
import { TweetCard } from './TweetCard';
import { TweetGridSkeleton } from './TweetGridSkeleton';

interface TweetFeedProps {
	tweets: Tweet[];
	isLoading?: boolean;
	skeletonCount?: number;
	emptyMessage?: string;
}

export function TweetFeed({
	tweets,
	isLoading = false,
	skeletonCount = 6,
	emptyMessage = 'No tweets yet. Be the first to share!',
}: TweetFeedProps) {
	return (
		<LoadingTransition
			isLoading={isLoading}
			size="lg"
			placement="page"
			ariaLabel="Loading tweets"
			loader={<TweetGridSkeleton count={skeletonCount} columns={3} ariaLabel="Loading posts" />}
		>
			{!tweets || tweets.length === 0 ? (
				<div className="flex min-h-[250px] flex-col items-center justify-center rounded-[3px] border border-dashed border-border p-8 text-center">
					<p className="text-sm font-medium text-muted-foreground">
						{emptyMessage}
					</p>
				</div>
			) : (
				<div className={CONTENT_GRID_CLASSES.TWEET}>
					{tweets.map((tweet) => (
						<TweetCard key={tweet._id} tweet={tweet} />
					))}
				</div>
			)}
		</LoadingTransition>
	);
}
