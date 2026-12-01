import { useQuery } from '@tanstack/react-query';
import {
	searchContent,
	type SearchContentParams,
} from '../api/search.api';
import { searchQueryKeys } from '../queries/search.query-keys';

export interface UseSearchResultsOptions {
	enabled?: boolean;
}

export function useSearchResults(
	params: SearchContentParams,
	options: UseSearchResultsOptions = {},
) {
	const hasQuery = params.q.trim().length > 0;
	const hasTag = (params.tag?.trim().length ?? 0) > 0;
	const enabled = (options.enabled ?? true) && (hasQuery || hasTag);

	return useQuery({
		queryKey: searchQueryKeys.results({ ...params }),
		queryFn: ({ signal }) => searchContent(params, signal),
		enabled,
		placeholderData:
			(params.page ?? 1) > 1 ? (previousData) => previousData : undefined,
		staleTime: 1000 * 60 * 2,
	});
}
