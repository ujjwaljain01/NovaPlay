import { ChatTextIcon } from '@/components/icons';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { QueryErrorState } from '@/components/common/QueryErrorState';
import { RubberBandGridContainer } from '@/components/motion';
import { TweetFeed } from '@/features/tweets/components/TweetFeed';
import { useTweets } from '@/features/tweets/hooks/useTweets';

export default function TweetsPage() {
	const { data, isLoading, isError, isFetching, refetch } = useTweets({ limit: 20 });
	const tweets = data?.docs ?? [];

	return (
		<ErrorBoundary>
			<RubberBandGridContainer className="mx-auto max-w-[1440px] space-y-6 px-6 py-6 xl:px-8">
				<header className="space-y-1">
					<h1 className="text-[21px] font-semibold tracking-[-0.02em] leading-snug text-foreground">Tweets</h1>
					<p className="text-sm text-muted-foreground">
						Latest thoughts and updates from creators.
					</p>
				</header>

				{isError ? (
					<QueryErrorState
						icon={<ChatTextIcon size={24} aria-hidden="true" />}
						title="Unable to load tweets"
						description="Please try again in a moment."
						isRetrying={isFetching}
						onRetry={() => void refetch()}
					/>
				) : (
					<TweetFeed
						tweets={tweets}
						isLoading={isLoading}
						skeletonCount={6}
						emptyMessage="No tweets found."
					/>
				)}
			</RubberBandGridContainer>
		</ErrorBoundary>
	);
}
