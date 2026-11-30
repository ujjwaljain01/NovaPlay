import { useMemo } from 'react';
import { useVideos } from './useVideos';
import { transformVideosToCardData } from '../transformers/video-card.transformer';

/**
 * Returns the ordered Up Next video recommendations (excluding currentVideoId)
 * and the immediate next video candidate for autoplay transitions.
 */
export function useRecommendedVideos(currentVideoId: string, limit = 12) {
	const { data, isLoading, isError } = useVideos({ limit });

	const recommendations = useMemo(
		() =>
			transformVideosToCardData(data?.docs ?? []).filter(
				(video) => video._id !== currentVideoId,
			),
		[data?.docs, currentVideoId],
	);

	const nextVideo = recommendations[0] ?? null;

	return {
		recommendations,
		nextVideo,
		isLoading,
		isError,
	};
}
