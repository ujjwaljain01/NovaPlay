import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
	CompassIcon,
	FireIcon,
	GameControllerIcon,
	MusicNotesIcon,
	NewspaperIcon,
	TrophyIcon,
	type Icon,
} from '@/components/icons';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingTransition } from '@/components/common/LoadingTransition';
import { LogoLoader } from '@/components/common/LogoLoader';
import { QueryErrorState } from '@/components/common/QueryErrorState';
import { RubberBandGridContainer } from '@/components/motion';
import { Button } from '@/components/ui/button';
import { CONTENT_GRID_CLASSES } from '@/constants/content-grid';
import {
	EXPLORE_CATEGORIES,
	type ExploreCategory,
	type ExploreContentType,
	type ExploreFeedItem,
	useExploreFeed,
} from '@/features/explore';
import { TweetCard } from '@/features/tweets/components/TweetCard';
import { TweetCardSkeleton } from '@/features/tweets/components/TweetCardSkeleton';
import { VideoCard } from '@/features/videos/components/VideoCard';
import { VideoCardSkeleton } from '@/features/videos/components/VideoCardSkeleton';
import { cn } from '@/lib/utils';
import { ROUTES } from '@/routes/route-paths';

const CATEGORY_META: Record<
	ExploreCategory,
	{ title: string; description: string; icon: Icon }
> = {
	trending: {
		title: 'Trending',
		description: 'Videos and tweets gaining velocity right now.',
		icon: FireIcon,
	},
	gaming: {
		title: 'Gaming',
		description: 'Gameplay highlights, esports, streams, and gaming posts.',
		icon: GameControllerIcon,
	},
	sports: {
		title: 'Sports',
		description: 'Match moments, analysis, and sports community updates.',
		icon: TrophyIcon,
	},
	music: {
		title: 'Music',
		description: 'Performances, releases, mixes, and music conversations.',
		icon: MusicNotesIcon,
	},
	news: {
		title: 'News',
		description: 'Breaking updates, commentary, and current headlines.',
		icon: NewspaperIcon,
	},
};

const TYPE_PILLS: Array<{ value: ExploreContentType; label: string }> = [
	{ value: 'all', label: 'All' },
	{ value: 'videos', label: 'Videos' },
	{ value: 'tweets', label: 'Tweets' },
];

type ExploreSort = 'latest' | 'most-viewed' | 'trending';

const getExploreDate = (item: ExploreFeedItem) =>
	new Date(item.createdAt).getTime() || 0;

const getExploreViews = (item: ExploreFeedItem) =>
	item.feedType === 'video'
		? item.views
		: item.likesCount + item.commentsCount;

const getExploreEngagement = (item: ExploreFeedItem) => {
	const hoursSincePublished = Math.max(
		0,
		(Date.now() - new Date(item.createdAt).getTime()) / 3_600_000,
	);
	const engagement =
		item.feedType === 'video'
			? item.views
			: item.likesCount * 3 + item.commentsCount * 5;
	return engagement / Math.pow(hoursSincePublished + 2, 1.5);
};

function parseCategory(raw?: string): ExploreCategory | null {
	const normalized = (raw ?? '').trim().toLowerCase();
	if ((EXPLORE_CATEGORIES as readonly string[]).includes(normalized)) {
		return normalized as ExploreCategory;
	}
	return null;
}

function parseContentType(raw: string | null): ExploreContentType {
	if (raw === 'videos' || raw === 'tweets') return raw;
	return 'all';
}

export default function ExplorePage() {
	const { category: rawCategory } = useParams<{ category: string }>();
	const [searchParams, setSearchParams] = useSearchParams();
	const [sortBy, setSortBy] = useState<ExploreSort>('trending');
	const sentinelRef = useRef<HTMLDivElement | null>(null);

	const category = parseCategory(rawCategory);
	const contentType = parseContentType(searchParams.get('type'));

	const {
		data,
		isLoading,
		isError,
		isFetching,
		hasNextPage,
		isFetchingNextPage,
		fetchNextPage,
		refetch,
	} = useExploreFeed(category, contentType);

	const items = useMemo(() => {
		const seen = new Set<string>();
		const flattened: ExploreFeedItem[] = [];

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
	const sortedItems = useMemo(() => {
		const sorted = [...items];
		if (sortBy === 'latest') {
			return sorted.sort((a, b) => getExploreDate(b) - getExploreDate(a));
		}
		if (sortBy === 'most-viewed') {
			return sorted.sort((a, b) => getExploreViews(b) - getExploreViews(a));
		}
		return sorted.sort((a, b) => getExploreEngagement(b) - getExploreEngagement(a));
	}, [items, sortBy]);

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

	const handleTypeChange = (nextType: ExploreContentType) => {
		const nextParams = new URLSearchParams(searchParams);
		if (nextType === 'all') {
			nextParams.delete('type');
		} else {
			nextParams.set('type', nextType);
		}
		setSearchParams(nextParams);
	};

	if (!category) {
		return (
			<ErrorBoundary>
				<div className="mx-auto max-w-360 px-6 py-10 xl:px-8">
					<EmptyState
						icon={<CompassIcon size={40} />}
						title="Unsupported explore category"
						description="Choose Trending, Gaming, Sports, Music, or News to browse curated feeds."
						action={
							<div className="flex flex-wrap items-center justify-center gap-2">
								<Link to="/explore/trending">
									<Button className="rounded-[3px]">
										Go to Trending
									</Button>
								</Link>
								<Link to={ROUTES.HOME}>
									<Button
										variant="outline"
										className="rounded-[3px]"
									>
										Back to Home
									</Button>
								</Link>
							</div>
						}
					/>
				</div>
			</ErrorBoundary>
		);
	}

	const meta = CATEGORY_META[category];
	const CategoryIcon = meta.icon;

	return (
		<ErrorBoundary>
			<RubberBandGridContainer className="mx-auto max-w-360 space-y-6 px-6 py-6 xl:px-8">
				<header className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
					<div className="flex items-start gap-3.5">
						<span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[3px] bg-muted/40 text-foreground">
							<CategoryIcon size={24} weight="regular" />
						</span>
						<div className="space-y-1">
							<h1 className="text-[21px] font-semibold tracking-[-0.02em] leading-snug text-foreground">
								{meta.title}
							</h1>
							<p className="text-sm text-muted-foreground">
								{meta.description}
							</p>
						</div>
					</div>

					<div
						role="group"
						aria-label="Filter explore content type"
						className="flex flex-wrap items-center gap-1.5"
					>
						{TYPE_PILLS.map((pill) => {
							const isActive = contentType === pill.value;
							return (
								<button
									key={pill.value}
									type="button"
									aria-pressed={isActive}
									onClick={() => handleTypeChange(pill.value)}
									className={cn(
										'rounded-[3px] px-4 py-1.5 text-xs font-semibold transition-colors',
										isActive
										? 'bg-accent text-foreground'
											: 'bg-(--muted)/60 text-muted-foreground hover:bg-muted hover:text-foreground',
									)}
								>
									{pill.label}
								</button>
							);
						})}
					</div>
				</header>

				<div className="flex flex-wrap items-center justify-between gap-3" role="group" aria-label="Sort Explore feed">
					<span className="text-xs font-medium text-muted-foreground">Filter &amp; sort</span>
					<div className="flex items-center gap-1 rounded-[3px] border border-border bg-card p-1">
						{([
							['latest', 'Latest'],
							['most-viewed', 'Most Viewed'],
							['trending', 'Trending'],
					] as const).map(([value, label]) => (
							<button
								key={value}
								type="button"
								aria-pressed={sortBy === value}
								onClick={() => setSortBy(value)}
								className={cn(
									'rounded-[3px] px-3 py-1.5 text-xs font-medium transition-colors duration-200',
									sortBy === value
										? 'bg-(--video-card-hover) text-foreground'
										: 'text-muted-foreground hover:bg-(--video-card-hover) hover:text-foreground',
								)}
							>
								{label}
							</button>
						))}
					</div>
				</div>

				<LoadingTransition
					isLoading={isLoading}
					size="lg"
					placement="page"
					ariaLabel="Loading feed"
					loader={
						<div
							className={CONTENT_GRID_CLASSES.VIDEO}
							aria-label={`Loading ${meta.title.toLowerCase()} feed`}
							aria-busy="true"
						>
							{Array.from({ length: 6 }).map((_, index) => (
								contentType === 'videos' || (contentType === 'all' && index % 2 === 0) ? (
									<VideoCardSkeleton key={index} />
								) : (
									<TweetCardSkeleton key={index} />
								)
							))}
						</div>
					}
				>
					{isError ? (
						<QueryErrorState
							icon={<CategoryIcon size={24} aria-hidden="true" />}
							title={`Unable to load ${meta.title} feed`}
							description="Something went wrong while fetching explore content."
							isRetrying={isFetching}
							onRetry={() => void refetch()}
						/>
					) : items.length === 0 ? (
						<EmptyState
							icon={<CategoryIcon size={40} />}
							title={`No ${meta.title.toLowerCase()} posts yet`}
							description={
								contentType === 'all'
									? `No videos or tweets tagged for ${meta.title.toLowerCase()} yet.`
									: `No ${contentType} found in ${meta.title.toLowerCase()} yet.`
							}
						/>
					) : (
						<>
							<div className={CONTENT_GRID_CLASSES.VIDEO}>
							{sortedItems.map((item) =>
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
