import { LoadingTransition } from '@/components/common/LoadingTransition';
import { useRecommendedVideos } from '../../hooks/useRecommendedVideos';
import { VideoCard } from '../VideoCard';

export interface RecommendationsSidebarProps {
	currentVideoId: string;
}

export function RecommendationsSidebar({
	currentVideoId,
}: RecommendationsSidebarProps) {
	const { recommendations, isLoading } = useRecommendedVideos(currentVideoId);

	return (
		<div className="space-y-4">
			<h3 className="text-base font-bold tracking-tight text-foreground">
				Up Next
			</h3>

			<LoadingTransition
				isLoading={isLoading}
				size="md"
				placement="section"
				ariaLabel="Loading recommendations"
			>
				{recommendations.length > 0 ? (
					<div className="space-y-3">
						{recommendations.map((v) => (
							<VideoCard key={v._id} video={v} layout="horizontal" />
						))}
					</div>
				) : (
					<p className="text-sm text-muted-foreground">
						No recommendations available.
					</p>
				)}
			</LoadingTransition>
		</div>
	);
}
