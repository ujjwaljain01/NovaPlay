import { useEffect, useMemo, useRef } from 'react';
import { UsersThreeIcon } from '@/components/icons';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingTransition } from '@/components/common/LoadingTransition';
import { LogoLoader } from '@/components/common/LogoLoader';
import { QueryErrorState } from '@/components/common/QueryErrorState';
import { RubberBandGridContainer } from '@/components/motion';
import { SidebarSignInPrompt } from '@/components/navigation/sidebar/SidebarSignInPrompt';
import { Button } from '@/components/ui/button';
import { CONTENT_GRID_CLASSES } from '@/constants/content-grid';
import { useAuthStore } from '@/features/auth/auth.store';
import { SubscriptionsSkeleton } from '@/features/subscriptions/components/SubscriptionsSkeleton';
import { useSubscriptionsFeed } from '@/features/subscriptions/hooks/useSubscriptionsFeed';
import type { SubscriptionFeedItem } from '@/features/subscriptions/types/subscriptions.schemas';
import { TweetCard } from '@/features/tweets/components/TweetCard';
import { VideoCard } from '@/features/videos/components/VideoCard';

export default function SubscriptionsPage() {
	const { isAuthenticated, isLoading: isAuthLoading } = useAuthStore();
	const sentinelRef = useRef<HTMLDivElement | null>(null);

	const {
		data,
		isLoading,
		isError,
		isFetching,
		hasNextPage,
		isFetchingNextPage,
		fetchNextPage,
		refetch,
	} = useSubscriptionsFeed(isAuthenticated);

	const items = useMemo(() => {
		const seen = new Set<string>();
		const flattened: SubscriptionFeedItem[] = [];
		for (const page of data?.pages ?? []) {
			for (const item of page.items) {
				const key = `${item.feedType}-${item._id}`;
				if (!seen.has(key)) {
					seen.add(key);
					flattened.push(item);
				}
			}
		}
		return flattened;
	}, [data]);

	useEffect(() => {
		const node = sentinelRef.current;
		if (!node || !hasNextPage || isFetchingNextPage) return;

		const observer = new IntersectionObserver(
			(entries) => {
				if (entries[0]?.isIntersecting) {
					void fetchNextPage();
				}
			},
			{ rootMargin: '200px' },
		);

		observer.observe(node);
		return () => observer.disconnect();
	}, [hasNextPage, isFetchingNextPage, fetchNextPage]);

	return (
		<ErrorBoundary>
			<RubberBandGridContainer className="mx-auto max-w-[1440px] space-y-6 px-6 py-6 xl:px-8">
				<header className="space-y-1">
					<h1 className="text-[21px] font-semibold tracking-[-0.02em] leading-snug text-foreground">
						Subscriptions
					</h1>
					<p className="text-sm text-muted-foreground">
						Latest videos and tweets from channels you follow.
					</p>
				</header>

				<LoadingTransition
					isLoading={isAuthLoading || (isAuthenticated && isLoading)}
					size="lg"
					placement="page"
					ariaLabel="Loading subscriptions"
					loader={<SubscriptionsSkeleton count={6} />}
				>
					{!isAuthenticated ? (
						<div className="py-10">
							<SidebarSignInPrompt
								variant="page"
								title="Sign in to view"
								description="Sign in to see the latest videos and tweets from creators you subscribe to."
							/>
						</div>
					) : isError ? (
						<QueryErrorState
							icon={<UsersThreeIcon size={24} aria-hidden="true" />}
							title="Unable to load subscriptions feed"
							description="Something went wrong while loading your feed."
							isRetrying={isFetching}
							onRetry={() => void refetch()}
						/>
					) : items.length === 0 ? (
						<EmptyState
							icon={<UsersThreeIcon size={40} />}
							title="No subscriptions feed items yet"
							description="Subscribe to creators to see their latest videos and tweets here."
						/>
					) : (
						<>
							<div className={CONTENT_GRID_CLASSES.VIDEO}>
								{items.map((item) =>
									item.feedType === 'video' ? (
										<VideoCard
											key={`video-${item._id}`}
											video={{
												_id: item._id,
												title: item.title,
												thumbnailUrl: item.thumbnailUrl ?? null,
												duration: item.duration,
												views: item.views,
												createdAt: item.createdAt,
												owner: item.owner,
											}}
										/>
									) : (
										<TweetCard
											key={`tweet-${item._id}`}
											tweet={{
												_id: item._id,
												content: item.content,
												createdAt: item.createdAt,
												owner: item.owner,
												likesCount: item.likesCount,
												commentsCount: item.commentsCount,
												isLiked: item.isLiked,
											}}
										/>
									),
								)}
							</div>

							{hasNextPage && (
								<div
									ref={sentinelRef}
									className="flex justify-center pt-6"
								>
									<Button
										type="button"
										variant="outline"
										onClick={() => void fetchNextPage()}
										disabled={isFetchingNextPage}
										className="min-w-28 rounded-[3px]"
									>
										{isFetchingNextPage ? (
											<LogoLoader size="xs" inline />
										) : (
											'Load more'
										)}
									</Button>
								</div>
							)}
						</>
					)}
				</LoadingTransition>
			</RubberBandGridContainer>
		</ErrorBoundary>
	);
}
