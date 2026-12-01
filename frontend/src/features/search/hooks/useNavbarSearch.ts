import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
	searchContent,
} from '../api/search.api';
import type {
	SearchDate,
	SearchResponse,
	SearchType,
} from '../types/search.schemas';
import {
	buildNavbarSearchGroups,
	buildNavbarSearchRequestParams,
	type NavbarSearchGroup,
} from '../utils/navbar-search.utils';

const DEBOUNCE_MS = 300;

type NavbarSearchStatus = 'idle' | 'loading' | 'success' | 'error';

interface NavbarSearchState {
	key: string;
	status: NavbarSearchStatus;
	responses: SearchResponse[];
	error: unknown;
}

export interface UseNavbarSearchParams {
	query: string;
	type: SearchType;
	date: SearchDate;
	enabled?: boolean;
}

const idleState = (): NavbarSearchState => ({
	key: '',
	status: 'idle',
	responses: [],
	error: null,
});

export function useNavbarSearch({
	query,
	type,
	date,
	enabled = true,
}: UseNavbarSearchParams) {
	const normalizedQuery = query.trim();
	const canSearch = enabled && normalizedQuery.length > 0;
	const params = useMemo(
		() => buildNavbarSearchRequestParams(normalizedQuery, type, date),
		[date, normalizedQuery, type],
	);
	const requestKey = JSON.stringify(params);
	const [state, setState] = useState<NavbarSearchState>(idleState);
	const stateRef = useRef(state);
	const requestGenerationRef = useRef(0);
	const [retryVersion, setRetryVersion] = useState(0);

	const updateState = useCallback((nextState: NavbarSearchState) => {
		stateRef.current = nextState;
		setState(nextState);
	}, []);

	useEffect(() => {
		if (!canSearch) return;

		const previousState = stateRef.current;
		if (previousState.key === requestKey && previousState.status === 'success') {
			return;
		}

		const controller = new AbortController();
		const requestGeneration = ++requestGenerationRef.current;
		updateState({
			key: requestKey,
			status: 'loading',
			responses: [],
			error: null,
		});

		const timeoutId = window.setTimeout(() => {
			void Promise.all(
				params.map((requestParams) =>
					searchContent(requestParams, controller.signal),
				),
			)
				.then((responses) => {
					if (
						controller.signal.aborted ||
						requestGenerationRef.current !== requestGeneration
					) {
						return;
					}
					updateState({
						key: requestKey,
						status: 'success',
						responses,
						error: null,
					});
				})
				.catch((error: unknown) => {
					if (
						controller.signal.aborted ||
						requestGenerationRef.current !== requestGeneration
					) {
						return;
					}
					updateState({
						key: requestKey,
						status: 'error',
						responses: [],
						error,
					});
				});
		}, DEBOUNCE_MS);

		return () => {
			window.clearTimeout(timeoutId);
			controller.abort();
			if (requestGenerationRef.current === requestGeneration) {
				requestGenerationRef.current += 1;
			}
		};
	}, [
		canSearch,
		date,
		normalizedQuery,
		params,
		requestKey,
		retryVersion,
		type,
		updateState,
	]);

	const retry = useCallback(() => {
		setRetryVersion((version) => version + 1);
	}, []);

	const currentState = !normalizedQuery
		? idleState()
		: state.key === requestKey
			? state
			: {
					key: requestKey,
					status: canSearch ? 'loading' as const : 'idle' as const,
					responses: [],
					error: null,
				};
	const groups = useMemo<NavbarSearchGroup[]>(
		() => buildNavbarSearchGroups(currentState.responses, normalizedQuery),
		[currentState.responses, normalizedQuery],
	);

	return {
		responses: currentState.responses,
		groups,
		status: currentState.status,
		isLoading: currentState.status === 'loading',
		isError: currentState.status === 'error',
		error: currentState.error,
		retry,
	};
}
