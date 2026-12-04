import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getStudioAnalytics } from '../api/studio.api';
import { studioQueryKeys } from '../queries/studio.query-keys';
import type {
	AnalyticsGranularity,
	AnalyticsRange,
} from '../types/studio.schemas';

export function useStudioAnalytics(
	range: AnalyticsRange = '30d',
	granularity: AnalyticsGranularity = 'day',
) {
	return useQuery({
		queryKey: studioQueryKeys.analytics(range, granularity),
		queryFn: () => getStudioAnalytics({ range, granularity }),
		staleTime: 1000 * 60 * 2,
		placeholderData: keepPreviousData,
	});
}
