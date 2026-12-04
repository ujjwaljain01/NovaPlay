export const PREFETCH_INTENT_DELAY_MS = 80;
export const VIDEO_PREFETCH_STALE_TIME_MS = 1000 * 60 * 5;
export const CHANNEL_PREFETCH_STALE_TIME_MS = 1000 * 60 * 5;
export const TWEET_PREFETCH_STALE_TIME_MS = 1000 * 60 * 2;

export type PrefetchTarget =
	| { kind: 'watch'; videoId: string; dedupeKey: string }
	| { kind: 'channel'; username: string; viaHandle: boolean; dedupeKey: string }
	| { kind: 'tweet'; tweetId: string; dedupeKey: string };

export type RouteToInput = string | { pathname?: string } | null | undefined;

export interface NavigatorConnectionLike {
	connection?: {
		saveData?: boolean;
	};
}

export interface PrefetchQueryClientLike {
	prefetchQuery: <TData = unknown>(options: {
		queryKey: readonly unknown[];
		queryFn: () => Promise<TData>;
		staleTime?: number;
	}) => Promise<void>;
	getQueryState?: (queryKey: readonly unknown[]) =>
		| {
				dataUpdatedAt?: number;
				fetchStatus?: string;
				isInvalidated?: boolean;
		  }
		| undefined;
}

export interface RoutePrefetchDependencies {
	queryClient: PrefetchQueryClientLike;
	loaders: {
		watch: () => Promise<unknown>;
		channel: () => Promise<unknown>;
		handleChannel: () => Promise<unknown>;
		tweetWatch: () => Promise<unknown>;
	};
	queries: {
		videoDetailKey: (videoId: string) => readonly unknown[];
		getVideo: (videoId: string) => Promise<unknown>;
		channelProfileKey: (username: string) => readonly unknown[];
		getChannelProfile: (username: string) => Promise<unknown>;
		channelVideosKey: (username: string) => readonly unknown[];
		getChannelVideos: (username: string) => Promise<unknown>;
		tweetDetailKey: (tweetId: string) => readonly unknown[];
		getTweetById: (tweetId: string) => Promise<unknown>;
	};
	getNavigator?: () => NavigatorConnectionLike | undefined;
	now?: () => number;
}

export function normalizeTargetPathname(to: RouteToInput): string {
	if (!to) return '';
	const raw = typeof to === 'string' ? to : to.pathname ?? '';
	if (!raw) return '';
	const withoutHash = raw.split('#')[0] ?? '';
	const withoutSearch = withoutHash.split('?')[0] ?? '';
	if (!withoutSearch) return '';
	if (withoutSearch.length > 1 && withoutSearch.endsWith('/')) {
		return withoutSearch.slice(0, -1);
	}
	return withoutSearch;
}

function safeDecode(segment: string): string {
	try {
		return decodeURIComponent(segment).trim();
	} catch {
		return segment.trim();
	}
}

export function matchPrefetchTarget(to: RouteToInput): PrefetchTarget | null {
	const pathname = normalizeTargetPathname(to);
	if (!pathname.startsWith('/')) return null;

	const watchMatch = /^\/watch\/([^/]+)$/.exec(pathname);
	if (watchMatch?.[1]) {
		const videoId = safeDecode(watchMatch[1]);
		if (!videoId) return null;
		return { kind: 'watch', videoId, dedupeKey: `watch:${videoId}` };
	}

	const channelMatch = /^\/channel\/([^/]+)$/.exec(pathname);
	if (channelMatch?.[1]) {
		const username = safeDecode(channelMatch[1]);
		if (!username) return null;
		return {
			kind: 'channel',
			username,
			viaHandle: false,
			dedupeKey: `channel:${username.toLowerCase()}`,
		};
	}

	const tweetMatch = /^\/tweets\/([^/]+)$/.exec(pathname);
	if (tweetMatch?.[1]) {
		const tweetId = safeDecode(tweetMatch[1]);
		if (!tweetId) return null;
		return { kind: 'tweet', tweetId, dedupeKey: `tweet:${tweetId}` };
	}

	const handleMatch = /^\/@([^/]+)$/.exec(pathname);
	if (handleMatch?.[1]) {
		const username = safeDecode(handleMatch[1]);
		if (!username) return null;
		return {
			kind: 'channel',
			username,
			viaHandle: true,
			dedupeKey: `channel:${username.toLowerCase()}`,
		};
	}

	return null;
}

export function isPrefetchAllowed(nav?: NavigatorConnectionLike | null): boolean {
	const targetNav =
		nav !== undefined
			? nav
			: typeof navigator !== 'undefined'
				? (navigator as NavigatorConnectionLike)
				: undefined;
	return targetNav?.connection?.saveData !== true;
}

function isQueryFresh(
	queryClient: PrefetchQueryClientLike,
	queryKey: readonly unknown[],
	staleTime: number,
	now: number,
): boolean {
	const state = queryClient.getQueryState?.(queryKey);
	if (!state) return false;
	if (state.fetchStatus === 'fetching') return true;
	if (state.isInvalidated) return false;
	if (!state.dataUpdatedAt) return false;
	return now - state.dataUpdatedAt < staleTime;
}

export function createRoutePrefetcher(deps: RoutePrefetchDependencies) {
	const inFlight = new Map<string, Promise<void>>();
	const getNow = deps.now ?? (() => Date.now());

	const runQueryPrefetch = <TData>(
		queryKey: readonly unknown[],
		queryFn: () => Promise<TData>,
		staleTime: number,
	): Promise<void> => {
		if (isQueryFresh(deps.queryClient, queryKey, staleTime, getNow())) {
			return Promise.resolve();
		}
		return deps.queryClient.prefetchQuery({
			queryKey,
			queryFn,
			staleTime,
		});
	};

	const prefetchRouteTarget = (to: RouteToInput): Promise<void> => {
		const nav = deps.getNavigator ? deps.getNavigator() : undefined;
		if (!isPrefetchAllowed(nav)) {
			return Promise.resolve();
		}

		const target = matchPrefetchTarget(to);
		if (!target) {
			return Promise.resolve();
		}

		const existing = inFlight.get(target.dedupeKey);
		if (existing) {
			return existing;
		}

		const task = (async () => {
			if (target.kind === 'watch') {
				await Promise.allSettled([
					deps.loaders.watch(),
					runQueryPrefetch(
						deps.queries.videoDetailKey(target.videoId),
						() => deps.queries.getVideo(target.videoId),
						VIDEO_PREFETCH_STALE_TIME_MS,
					),
				]);
				return;
			}

			if (target.kind === 'channel') {
				const chunkLoader = target.viaHandle
					? deps.loaders.handleChannel
					: deps.loaders.channel;
				await Promise.allSettled([
					chunkLoader(),
					runQueryPrefetch(
						deps.queries.channelProfileKey(target.username),
						() => deps.queries.getChannelProfile(target.username),
						CHANNEL_PREFETCH_STALE_TIME_MS,
					),
					runQueryPrefetch(
						deps.queries.channelVideosKey(target.username),
						() => deps.queries.getChannelVideos(target.username),
						CHANNEL_PREFETCH_STALE_TIME_MS,
					),
				]);
				return;
			}

			await Promise.allSettled([
				deps.loaders.tweetWatch(),
				runQueryPrefetch(
					deps.queries.tweetDetailKey(target.tweetId),
					() => deps.queries.getTweetById(target.tweetId),
					TWEET_PREFETCH_STALE_TIME_MS,
				),
			]);
		})().finally(() => {
			inFlight.delete(target.dedupeKey);
		});

		inFlight.set(target.dedupeKey, task);
		return task;
	};

	return {
		prefetchRouteTarget,
		inFlightSize: () => inFlight.size,
	};
}

export interface PrefetchIntentOptions {
	delayMs?: number;
	setTimer?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
	clearTimer?: (id: ReturnType<typeof setTimeout>) => void;
}

export function createPrefetchIntentController(
	onTrigger: () => void,
	options: PrefetchIntentOptions = {},
) {
	const delayMs = options.delayMs ?? PREFETCH_INTENT_DELAY_MS;
	const scheduleTimer = options.setTimer ?? setTimeout;
	const cancelTimer = options.clearTimer ?? clearTimeout;
	let timerId: ReturnType<typeof setTimeout> | null = null;

	const cancel = () => {
		if (timerId !== null) {
			cancelTimer(timerId);
			timerId = null;
		}
	};

	const schedule = () => {
		cancel();
		if (delayMs <= 0) {
			onTrigger();
			return;
		}
		timerId = scheduleTimer(() => {
			timerId = null;
			onTrigger();
		}, delayMs);
	};

	return {
		schedule,
		cancel,
		isPending: () => timerId !== null,
	};
}

export interface PrefetchHandlers {
	onMouseEnter: () => void;
	onMouseLeave: () => void;
	onFocus: () => void;
	onBlur: () => void;
}

export interface ComposableTargetHandlers<
	TMouseEvent = unknown,
	TFocusEvent = unknown,
> {
	onMouseEnter?: (event: TMouseEvent) => void;
	onMouseLeave?: (event: TMouseEvent) => void;
	onFocus?: (event: TFocusEvent) => void;
	onBlur?: (event: TFocusEvent) => void;
}

/**
 * Merges route-prefetch intent handlers with optional caller event handlers
 * without dropping or reordering either callback.
 */
export function composePrefetchHandlers<TMouseEvent, TFocusEvent>(
	prefetchHandlers: PrefetchHandlers,
	callerHandlers: ComposableTargetHandlers<TMouseEvent, TFocusEvent>,
) {
	return {
		onMouseEnter: (event: TMouseEvent) => {
			prefetchHandlers.onMouseEnter();
			callerHandlers.onMouseEnter?.(event);
		},
		onMouseLeave: (event: TMouseEvent) => {
			prefetchHandlers.onMouseLeave();
			callerHandlers.onMouseLeave?.(event);
		},
		onFocus: (event: TFocusEvent) => {
			prefetchHandlers.onFocus();
			callerHandlers.onFocus?.(event);
		},
		onBlur: (event: TFocusEvent) => {
			prefetchHandlers.onBlur();
			callerHandlers.onBlur?.(event);
		},
	};
}
