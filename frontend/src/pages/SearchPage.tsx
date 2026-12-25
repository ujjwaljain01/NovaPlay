import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MagnifyingGlassIcon } from '@/components/icons';
import { toast } from 'sonner';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { LoadingTransition } from '@/components/common/LoadingTransition';
import { QueryErrorState } from '@/components/common/QueryErrorState';
import { RubberBandGridContainer } from '@/components/motion';
import { Button } from '@/components/ui/button';
import { SearchFilters } from '@/features/search/components/SearchFilters';
import { SearchResultCard } from '@/features/search/components/SearchResultCard';
import { SearchResultsSkeleton } from '@/features/search/components/SearchResultsSkeleton';
import { useInterleavedSearchResults } from '@/features/search/hooks/useInterleavedSearchResults';
import type {
	SearchDate,
	SearchType,
} from '@/features/search/types/search.schemas';
import { TweetCard } from '@/features/tweets/components/TweetCard';
import { cn } from '@/lib/utils';

export default function SearchPage() {
	const [searchParams, setSearchParams] = useSearchParams();
	const q = searchParams.get('q') ?? '';
	const tag = searchParams.get('tag') ?? '';
	const type = (searchParams.get('type') as SearchType) || 'all';
	const date = (searchParams.get('date') as SearchDate) || 'anytime';
	const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

	const normalizedTag = tag.trim().replace(/^#+/, '');
	const hasSearchCriteria = q.trim().length > 0 || normalizedTag.length > 0;
	const displayTerm = normalizedTag ? `#${normalizedTag}` : q.trim();

	const {
		mode,
		interleaved,
		scopedResults,
		totalResults,
		hasAnyResults,
		hasNextPage,
		isLoading,
		isFetching,
		isError,
		error,
		refetch,
	} = useInterleavedSearchResults({
		q,
		tag: normalizedTag || undefined,
		type,
		date,
		page,
		limit: 10,
	});

	useEffect(() => {
		if (isError) {
			toast.error(error?.message || 'Failed to load search results');
		}
	}, [isError, error]);

	const setPage = (nextPage: number) => {
		const next = new URLSearchParams(searchParams);
		next.set('page', String(nextPage));
		setSearchParams(next);
	};

	return (
		<ErrorBoundary>
			<RubberBandGridContainer className="mx-auto max-w-[1440px] space-y-6 px-6 py-6 xl:px-8">
				<header className="space-y-1">
					<h1 className="text-[21px] font-semibold tracking-[-0.02em] leading-snug text-[var(--foreground)]">
						{displayTerm ? `Results for "${displayTerm}"` : 'Search'}
					</h1>
					{!isLoading && !isError && hasSearchCriteria ? (
						<p className="text-sm text-[var(--muted-foreground)]">
							{totalResults}{' '}
							{totalResults === 1 ? 'result' : 'results'} found
						</p>
					) : null}
				</header>

				<SearchFilters />

				{!hasSearchCriteria ? (
					<EmptyState
						icon={<MagnifyingGlassIcon size={40} />}
						title="Enter a search query"
						description="Search for videos, channels, playlists, or tweets."
					/>
				) : (
					<LoadingTransition
						isLoading={isLoading}
						size="lg"
						placement="page"
						ariaLabel="Searching"
						loader={<SearchResultsSkeleton videoCount={4} />}
					>
						{isError ? (
							<QueryErrorState
								icon={<MagnifyingGlassIcon size={24} aria-hidden="true" />}
								title="Search failed"
								description="Could not fetch results. Please try again."
								isRetrying={isFetching}
								onRetry={() => void refetch()}
							/>
						) : !hasAnyResults ? (
							<EmptyState
								icon={<MagnifyingGlassIcon size={40} />}
								title="No results found"
								description={`No matches found for "${displayTerm}". Try adjusting your filters.`}
							/>
						) : (
							<>
								{mode === 'all' ? (
									<div className="space-y-6">
										{interleaved.topVideos.length > 0 ? (
											<div className="space-y-4">
												{interleaved.topVideos.map(
													(video) => (
														<SearchResultCard
															key={`video-${video._id}`}
															result={video}
														/>
													),
												)}
											</div>
										) : null}

										{interleaved.tweets.length > 0 ? (
											<section
												aria-label="Matching tweets"
												className="grid grid-cols-1 gap-4 md:grid-cols-3"
											>
												{interleaved.tweets.map(
													(tweet) => (
														<TweetCard
															key={`tweet-${tweet._id}`}
															tweet={tweet}
														/>
													),
												)}
											</section>
										) : null}

										{interleaved.remainingVideos.length >
										0 ? (
											<div className="space-y-4">
												{interleaved.remainingVideos.map(
													(video) => (
														<SearchResultCard
															key={`video-${video._id}`}
															result={video}
														/>
													),
												)}
											</div>
										) : null}
									</div>
								) : (
									<div
										className={cn(
											type === 'tweets'
												? 'grid grid-cols-1 gap-4 md:grid-cols-3'
												: 'space-y-4',
										)}
									>
										{scopedResults.map((result) => (
											<SearchResultCard
												key={`${result.contentType}-${result._id}`}
												result={result}
											/>
										))}
									</div>
								)}

								{page > 1 || hasNextPage ? (
									<div className="mt-6 flex items-center justify-end gap-2">
										<Button
											type="button"
											variant="outline"
											size="sm"
											disabled={page <= 1}
											onClick={() => setPage(page - 1)}
										>
											Previous
										</Button>
										<span className="text-xs text-[var(--muted-foreground)]">
											Page {page}
										</span>
										<Button
											type="button"
											variant="outline"
											size="sm"
											disabled={!hasNextPage}
											onClick={() => setPage(page + 1)}
										>
											Next
										</Button>
									</div>
								) : null}
							</>
						)}
					</LoadingTransition>
				)}
			</RubberBandGridContainer>
		</ErrorBoundary>
	);
}
