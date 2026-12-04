export interface ScrollStoreStorage {
	getItem: (key: string) => string | null;
	setItem: (key: string, value: string) => void;
}

export interface ScrollAttemptOutcome {
	status: 'noop' | 'restored' | 'waiting';
	targetY: number;
	appliedY: number;
}

export const SCROLL_STORAGE_KEY = 'novaplay-scroll-positions';
export const MAX_STORED_SCROLL_ENTRIES = 50;
export const ASYNC_SCROLL_RESTORE_TIMEOUT_MS = 1500;

const SCROLL_CANCEL_KEYS = new Set([
	'ArrowUp',
	'ArrowDown',
	'PageUp',
	'PageDown',
	'Home',
	'End',
	' ',
	'Spacebar',
]);

export function isScrollCancelKey(key: string): boolean {
	return SCROLL_CANCEL_KEYS.has(key);
}

export function canReachScrollOffset(
	targetY: number,
	scrollHeight: number,
	viewportHeight: number,
	tolerancePx = 2,
): boolean {
	if (targetY <= 0) return true;
	const maxScroll = Math.max(0, scrollHeight - viewportHeight);
	return maxScroll + tolerancePx >= targetY;
}

export function createScrollPositionRegistry(storage?: ScrollStoreStorage | null) {
	const positions = new Map<string, number>();

	if (storage) {
		try {
			const raw = storage.getItem(SCROLL_STORAGE_KEY);
			if (raw) {
				const parsed = JSON.parse(raw) as Record<string, unknown>;
				if (parsed && typeof parsed === 'object') {
					for (const [key, value] of Object.entries(parsed)) {
						if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
							positions.set(key, value);
						}
					}
				}
			}
		} catch {
			// Ignore malformed storage payloads
		}
	}

	const persist = () => {
		if (!storage) return;
		try {
			const serialized = JSON.stringify(Object.fromEntries(positions));
			storage.setItem(SCROLL_STORAGE_KEY, serialized);
		} catch {
			// Ignore storage quota / private mode errors
		}
	};

	const set = (key: string, y: number) => {
		if (!key || !Number.isFinite(y)) return;
		const normalized = Math.max(0, Math.round(y));
		if (positions.has(key)) {
			positions.delete(key);
		}
		positions.set(key, normalized);
		while (positions.size > MAX_STORED_SCROLL_ENTRIES) {
			const oldestKey = positions.keys().next().value;
			if (oldestKey === undefined) break;
			positions.delete(oldestKey);
		}
		persist();
	};

	const get = (key: string): number | undefined => {
		if (!key) return undefined;
		return positions.get(key);
	};

	return {
		get,
		set,
		size: () => positions.size,
	};
}

export interface AsyncScrollControllerOptions {
	targetY: number;
	getMetrics: () => { scrollHeight: number; viewportHeight: number; scrollY: number };
	scrollToY: (y: number) => void;
	observeResize: (onResize: () => void) => () => void;
	registerCancelListeners: (onCancel: () => void) => () => void;
	timeoutMs?: number;
	setTimer?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
	clearTimer?: (id: ReturnType<typeof setTimeout>) => void;
	onDone?: (outcome: ScrollAttemptOutcome) => void;
}

/**
 * Coordinates deferred scroll restoration on POP navigations when async or lazy-loaded
 * list content has not yet grown tall enough to reach the saved scroll offset.
 */
export function startAsyncScrollRestoration({
	targetY,
	getMetrics,
	scrollToY,
	observeResize,
	registerCancelListeners,
	timeoutMs = ASYNC_SCROLL_RESTORE_TIMEOUT_MS,
	setTimer = setTimeout,
	clearTimer = clearTimeout,
	onDone,
}: AsyncScrollControllerOptions): () => void {
	if (!Number.isFinite(targetY) || targetY <= 0) {
		onDone?.({ status: 'noop', targetY: 0, appliedY: 0 });
		return () => {};
	}

	let finished = false;
	let stopObserving: (() => void) | null = null;
	let stopCancelListeners: (() => void) | null = null;
	let timerId: ReturnType<typeof setTimeout> | null = null;

	const cleanup = () => {
		if (finished) return;
		finished = true;
		stopObserving?.();
		stopObserving = null;
		stopCancelListeners?.();
		stopCancelListeners = null;
		if (timerId !== null) {
			clearTimer(timerId);
			timerId = null;
		}
	};

	const tryRestore = (allowClampedFallback = false): boolean => {
		if (finished) return true;
		const { scrollHeight, viewportHeight, scrollY } = getMetrics();
		const reachable = canReachScrollOffset(targetY, scrollHeight, viewportHeight);

		if (reachable) {
			if (Math.abs(scrollY - targetY) > 2) {
				scrollToY(targetY);
			}
			cleanup();
			onDone?.({ status: 'restored', targetY, appliedY: targetY });
			return true;
		}

		if (allowClampedFallback) {
			const maxScroll = Math.max(0, scrollHeight - viewportHeight);
			if (maxScroll > 0 && Math.abs(scrollY - maxScroll) > 2) {
				scrollToY(maxScroll);
			}
			cleanup();
			onDone?.({ status: 'restored', targetY, appliedY: maxScroll });
			return true;
		}

		return false;
	};

	if (tryRestore(false)) {
		return cleanup;
	}

	stopCancelListeners = registerCancelListeners(() => {
		cleanup();
		onDone?.({ status: 'noop', targetY, appliedY: getMetrics().scrollY });
	});

	stopObserving = observeResize(() => {
		tryRestore(false);
	});

	timerId = setTimer(() => {
		tryRestore(true);
	}, timeoutMs);

	return cleanup;
}
