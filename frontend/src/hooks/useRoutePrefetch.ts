import { useCallback, useEffect, useRef } from 'react';
import { prefetchRouteTarget } from '@/routes/route-prefetch';
import {
	createPrefetchIntentController,
	PREFETCH_INTENT_DELAY_MS,
	type PrefetchHandlers,
	type RouteToInput,
} from '@/routes/route-prefetch-core';

export interface UseRoutePrefetchOptions {
	disabled?: boolean;
	delayMs?: number;
}

/**
 * Returns hover and keyboard-focus handlers that schedule a debounced route/query
 * prefetch and cancel cleanly on pointer leave, blur, or unmount.
 */
export function useRoutePrefetch(
	to: RouteToInput,
	{
		disabled = false,
		delayMs = PREFETCH_INTENT_DELAY_MS,
	}: UseRoutePrefetchOptions = {},
): PrefetchHandlers {
	const controllerRef = useRef<ReturnType<typeof createPrefetchIntentController> | null>(
		null,
	);

	useEffect(() => {
		const controller = createPrefetchIntentController(
			() => {
				void prefetchRouteTarget(to);
			},
			{ delayMs },
		);
		controllerRef.current = controller;
		return () => {
			controller.cancel();
			if (controllerRef.current === controller) {
				controllerRef.current = null;
			}
		};
	}, [to, delayMs]);

	const schedule = useCallback(() => {
		if (disabled) return;
		controllerRef.current?.schedule();
	}, [disabled]);

	const cancel = useCallback(() => {
		controllerRef.current?.cancel();
	}, []);

	return {
		onMouseEnter: schedule,
		onMouseLeave: cancel,
		onFocus: schedule,
		onBlur: cancel,
	};
}
