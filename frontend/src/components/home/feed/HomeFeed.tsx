import { LoadingTransition } from '@/components/common/LoadingTransition';
import { useHomeFeed } from '@/features/home';
import { HOME_SECTIONS, HOME_SECTION_ROUTES } from '@/constants/home-sections';
import { VideoSection } from '@/features/videos';
import { TweetSection } from '@/features/tweets';
import { Button } from '@/components/ui/button';
import { ArrowClockwiseIcon, SparkleIcon, FireIcon, VideoCameraIcon } from '@/components/icons';
import { VideoSectionSkeleton } from '@/features/videos/components/VideoSectionSkeleton';
import { TweetSectionSkeleton } from '@/features/tweets/components/TweetSectionSkeleton';
import type { ServerFeedFilterId } from '@/data/feed-filters';

export function HomeFeed({ filter = 'all', onReset }: { filter?: ServerFeedFilterId; onReset?: () => void }) {
	const {
		recommendedVideos,
		latestTweets,
		trendingVideos,
		communityTweets,
		latestVideos,
		isLoading,
		isError,
	} = useHomeFeed(filter);

	const hasVideos = recommendedVideos.length > 0 || trendingVideos.length > 0 || latestVideos.length > 0;
	const hasTweets = latestTweets.length > 0 || communityTweets.length > 0;

	return (
		<LoadingTransition
			isLoading={isLoading}
			size="lg"
			placement="page"
			ariaLabel="Loading feed"
			loader={
				<div className="space-y-10" aria-label="Loading feed" aria-busy="true">
					<VideoSectionSkeleton count={4} />
					<TweetSectionSkeleton count={4} />
					<VideoSectionSkeleton count={4} />
				</div>
			}
		>
			{isError ? (
				<div className="flex flex-col items-center justify-center rounded-[4px] border border-border bg-card px-6 py-16 text-center">
					<div className="mb-4 flex h-16 w-16 items-center justify-center rounded-[3px] bg-destructive/10 text-destructive">
						<ArrowClockwiseIcon size={40} />
					</div>
					<h3 className="section-title text-foreground">Unable to fetch feed</h3>
					<p className="mt-1 max-w-sm text-sm text-muted-foreground">
						Please check your connection or server status and try again.
					</p>
					<Button
						onClick={() => window.location.reload()}
						variant="outline"
						className="mt-4 gap-2 rounded-[3px]"
					>
						<ArrowClockwiseIcon size={16} />
						<span>Reload Page</span>
					</Button>
				</div>
			) : !hasVideos && !hasTweets ? (
				<div className="flex flex-col items-center justify-center py-24 text-center">
					<div className="mb-4 flex h-16 w-16 items-center justify-center rounded-[3px] bg-muted/40 text-foreground">
						<SparkleIcon size={40} />
					</div>
					<h3 className="text-xl font-bold text-[var(--foreground)]">No results for this filter</h3>
					<p className="mt-2 max-w-md text-sm text-[var(--muted-foreground)]">
						Try another feed filter to find videos and community updates.
					</p>
					{filter !== 'all' && (
						<Button
							onClick={onReset}
							className="mt-5 bg-foreground text-background hover:bg-foreground/90"
						>
							Reset to All
						</Button>
					)}
				</div>
			) : (
				<div className="space-y-12 pb-16">
			{/* Section 1: Recommended Videos */}
			{recommendedVideos.length > 0 && (
				<VideoSection
					title={HOME_SECTIONS.RECOMMENDED}
					videos={recommendedVideos}
					viewAllHref={HOME_SECTION_ROUTES.RECOMMENDED}
					icon={<SparkleIcon size={20} weight="fill" />}
				/>
			)}

			{/* Section 2: Latest Tweets */}
			{latestTweets.length > 0 && (
				<TweetSection
					title={HOME_SECTIONS.LATEST_TWEETS}
					tweets={latestTweets}
					viewAllHref={HOME_SECTION_ROUTES.LATEST_TWEETS}
				/>
			)}

			{/* Section 3: Trending Videos */}
			{trendingVideos.length > 0 && (
				<VideoSection
					title={HOME_SECTIONS.TRENDING}
					videos={trendingVideos}
					viewAllHref={HOME_SECTION_ROUTES.TRENDING}
					icon={<FireIcon size={20} weight="fill" className="text-[var(--live-red)]" />}
				/>
			)}

			{/* Section 4: Community Updates */}
			{communityTweets.length > 0 && (
				<TweetSection
					title="Community Updates"
					tweets={communityTweets}
					viewAllHref={HOME_SECTION_ROUTES.COMMUNITY_UPDATES}
				/>
			)}

			{/* Section 5: Latest Videos */}
			{latestVideos.length > 0 && (
				<VideoSection
					title={HOME_SECTIONS.LATEST}
					videos={latestVideos}
					viewAllHref={HOME_SECTION_ROUTES.LATEST}
					icon={<VideoCameraIcon size={20} weight="fill" />}
				/>
			)}
				</div>
			)}
		</LoadingTransition>
	);
}
