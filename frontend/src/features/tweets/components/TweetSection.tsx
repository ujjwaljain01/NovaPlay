import { FeedSectionHeader } from '@/components/common/FeedSectionHeader';
import { ChatsTeardropIcon } from '@/components/icons';
import { CONTENT_GRID_CLASSES } from '@/constants/content-grid';
import { ROUTES } from '@/routes/route-paths';
import type { Tweet } from '../types/tweet.types';
import { TweetCard } from './TweetCard';

interface TweetSectionProps {
	title: string;
	tweets: Tweet[];
	viewAllHref?: string;
}

export function TweetSection({
	title,
	tweets,
	viewAllHref = ROUTES.TWEETS,
}: TweetSectionProps) {
	if (!tweets || tweets.length === 0) return null;

	return (
		<section className="space-y-4">
			<FeedSectionHeader
				title={title}
				icon={
					<span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[3px] bg-muted/40 text-foreground">
						<ChatsTeardropIcon size={20} weight="fill" />
					</span>
				}
				viewAllHref={viewAllHref}
				viewAllLabel="Explore community"
			/>

			<div className={CONTENT_GRID_CLASSES.TWEET}>
				{tweets.map((tweet) => (
					<TweetCard key={tweet._id} tweet={tweet} />
				))}
			</div>
		</section>
	);
}
