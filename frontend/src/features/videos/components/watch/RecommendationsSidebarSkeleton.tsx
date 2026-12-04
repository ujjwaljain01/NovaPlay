import { VideoCardSkeleton } from '../VideoCardSkeleton';

export interface RecommendationsSidebarSkeletonProps {
	count?: number;
}

/**
 * Horizontal recommendation stack skeleton matching Up Next cards.
 */
export function RecommendationsSidebarSkeleton({
	count = 4,
}: RecommendationsSidebarSkeletonProps) {
	return (
		<div
			role="status"
			aria-busy="true"
			aria-label="Loading recommendations"
			className="space-y-3"
		>
			<span className="sr-only">Loading recommendations</span>
			<div aria-hidden="true" className="space-y-3">
				{Array.from({ length: count }).map((_, index) => (
					<VideoCardSkeleton key={index} layout="horizontal" />
				))}
			</div>
		</div>
	);
}
