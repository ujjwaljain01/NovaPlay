import { LoadingTransition } from '@/components/common/LoadingTransition';
import { TweetCardSkeleton } from './TweetCardSkeleton';
import type { Tweet } from '../types/tweet.types';
import { TweetCard } from './TweetCard';

interface TweetFeedProps {
	tweets: Tweet[];
	isLoading?: boolean;
	skeletonCount?: number;
	emptyMessage?: string;
}

export function TweetFeed({
	tweets,
	isLoading = false,
	emptyMessage = 'No tweets yet. Be the first to share!',
}: TweetFeedProps) {
	return (
		<LoadingTransition
			isLoading={isLoading}
			size="lg"
			placement="page"
			ariaLabel="Loading tweets"
			loader={
				<div
					className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
					aria-label="Loading posts"
					aria-busy="true"
				>
					{Array.from({ length: 6 }).map((_, index) => (
						<TweetCardSkeleton key={index} />
					))}
				</div>
			}
		>
			{!tweets || tweets.length === 0 ? (
				<div className="flex min-h-[250px] flex-col items-center justify-center rounded-[3px] border border-dashed border-border p-8 text-center">
					<p className="text-sm font-medium text-muted-foreground">
						{emptyMessage}
					</p>
				</div>
			) : (
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
					{tweets.map((tweet) => (
						<TweetCard key={tweet._id} tweet={tweet} />
					))}
				</div>
			)}
		</LoadingTransition>
	);
}
