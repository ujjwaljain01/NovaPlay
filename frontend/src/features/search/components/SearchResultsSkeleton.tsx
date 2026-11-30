import { Skeleton } from '@/components/ui/skeleton';
import { TweetCardSkeleton } from '@/features/tweets/components/TweetCardSkeleton';

interface SearchResultsSkeletonProps {
	showTweetGrid?: boolean;
	videoCount?: number;
}

function VideoRowSkeleton() {
	return (
		<div className="flex flex-col gap-4 rounded-[4px] border border-[var(--border)] bg-[var(--card)] p-3 sm:flex-row">
			<Skeleton className="aspect-video w-full shrink-0 rounded-[4px] sm:w-72 md:w-80" />
			<div className="flex flex-1 flex-col space-y-3 py-1">
				<Skeleton className="h-5 w-4/5 rounded" />
				<Skeleton className="h-3.5 w-40 rounded" />
				<div className="flex items-center gap-2 pt-1">
					<Skeleton className="h-6 w-6 rounded-full" />
					<Skeleton className="h-3.5 w-28 rounded" />
				</div>
				<div className="space-y-1.5 pt-1">
					<Skeleton className="h-3.5 w-full rounded" />
					<Skeleton className="h-3.5 w-2/3 rounded" />
				</div>
			</div>
		</div>
	);
}

export function SearchResultsSkeleton({
	showTweetGrid = true,
	videoCount = 4,
}: SearchResultsSkeletonProps) {
	return (
		<div className="space-y-6" aria-label="Loading search results">
			<div className="space-y-4">
				{Array.from({ length: videoCount }).map((_, index) => (
					<VideoRowSkeleton key={index} />
				))}
			</div>

			{showTweetGrid ? (
				<div className="grid grid-cols-1 gap-4 md:grid-cols-3">
					{Array.from({ length: 3 }).map((_, index) => (
						<TweetCardSkeleton key={index} />
					))}
				</div>
			) : null}
		</div>
	);
}
