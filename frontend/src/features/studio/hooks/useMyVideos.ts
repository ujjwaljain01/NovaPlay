import { useQuery } from '@tanstack/react-query';
import { getMyVideos } from '../api/studio.api';
import { studioQueryKeys } from '../queries/studio.query-keys';

const STUDIO_PROCESSING_POLL_INTERVAL_MS = 5000;

export function useMyVideos() {
	return useQuery({
		queryKey: studioQueryKeys.videos(),
		queryFn: getMyVideos,
		staleTime: 1000 * 60 * 2,
		refetchInterval: (query) =>
			query.state.data?.some(
				(video) => video.status === 'QUEUED' || video.status === 'PROCESSING',
			)
				? STUDIO_PROCESSING_POLL_INTERVAL_MS
				: false,
	});
}
