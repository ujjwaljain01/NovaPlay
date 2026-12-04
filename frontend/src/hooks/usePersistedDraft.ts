import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
	buildDraftStorageKey,
	DEFAULT_DRAFT_DEBOUNCE_MS,
	DEFAULT_DRAFT_TTL_MS,
	getBrowserLocalStorage,
	readPersistedDraft,
	removePersistedDraft,
	writePersistedDraft,
} from '@/lib/draft-storage';

export interface UsePersistedDraftOptions<T> {
	flow: string;
	entityId: string;
	userId?: string;
	initialData: T;
	enabled?: boolean;
	debounceMs?: number;
	ttlMs?: number;
	validate?: (value: unknown) => value is T;
	isEmpty?: (data: T) => boolean;
	isEqual?: (a: T, b: T) => boolean;
	onDiscard?: (initialData: T) => void;
}

function defaultIsEqual<T>(a: T, b: T): boolean {
	try {
		return JSON.stringify(a) === JSON.stringify(b);
	} catch {
		return false;
	}
}

function loadValidDraft<T>({
	storageKey,
	enabled,
	initialData,
	validate,
	isEmpty,
	isEqual,
}: {
	storageKey: string;
	enabled: boolean;
	initialData: T;
	validate?: (value: unknown) => value is T;
	isEmpty?: (data: T) => boolean;
	isEqual: (a: T, b: T) => boolean;
}): T | null {
	if (!enabled) return null;
	const stored = readPersistedDraft<T>({
		storage: getBrowserLocalStorage(),
		key: storageKey,
		validate,
	});
	if (stored === null || isEmpty?.(stored) || isEqual(stored, initialData)) {
		return null;
	}
	return stored;
}

export function usePersistedDraft<T>({
	flow,
	entityId,
	userId,
	initialData,
	enabled = true,
	debounceMs = DEFAULT_DRAFT_DEBOUNCE_MS,
	ttlMs = DEFAULT_DRAFT_TTL_MS,
	validate,
	isEmpty,
	isEqual = defaultIsEqual,
	onDiscard,
}: UsePersistedDraftOptions<T>) {
	const storageKey = useMemo(
		() => buildDraftStorageKey({ flow, entityId, userId }),
		[flow, entityId, userId],
	);

	const [restoredState, setRestoredState] = useState<{
		key: string;
		draft: T | null;
	}>(() => ({
		key: storageKey,
		draft: loadValidDraft({
			storageKey,
			enabled,
			initialData,
			validate,
			isEmpty,
			isEqual,
		}),
	}));

	if (restoredState.key !== storageKey) {
		setRestoredState({
			key: storageKey,
			draft: loadValidDraft({
				storageKey,
				enabled,
				initialData,
				validate,
				isEmpty,
				isEqual,
			}),
		});
	}

	const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const pendingDataRef = useRef<T | null>(null);

	const flushPending = useCallback(() => {
		if (timerRef.current !== null) {
			clearTimeout(timerRef.current);
			timerRef.current = null;
		}
		if (!enabled || pendingDataRef.current === null) return;
		const data = pendingDataRef.current;
		pendingDataRef.current = null;
		writePersistedDraft({
			storage: getBrowserLocalStorage(),
			key: storageKey,
			data,
			ttlMs,
		});
	}, [enabled, storageKey, ttlMs]);

	useEffect(() => {
		if (typeof window === 'undefined') return;
		const handlePageHide = () => flushPending();
		window.addEventListener('pagehide', handlePageHide);
		return () => {
			window.removeEventListener('pagehide', handlePageHide);
			flushPending();
		};
	}, [flushPending]);

	const clearDraft = useCallback(() => {
		if (timerRef.current !== null) {
			clearTimeout(timerRef.current);
			timerRef.current = null;
		}
		pendingDataRef.current = null;
		removePersistedDraft({
			storage: getBrowserLocalStorage(),
			key: storageKey,
		});
		setRestoredState({ key: storageKey, draft: null });
	}, [storageKey]);

	const saveDraft = useCallback(
		(nextData: T) => {
			if (!enabled) return;

			if (isEmpty?.(nextData) || isEqual(nextData, initialData)) {
				if (timerRef.current !== null) {
					clearTimeout(timerRef.current);
					timerRef.current = null;
				}
				pendingDataRef.current = null;
				removePersistedDraft({
					storage: getBrowserLocalStorage(),
					key: storageKey,
				});
				return;
			}

			pendingDataRef.current = nextData;
			if (timerRef.current !== null) {
				clearTimeout(timerRef.current);
			}
			timerRef.current = setTimeout(() => {
				timerRef.current = null;
				if (pendingDataRef.current === null) return;
				const dataToWrite = pendingDataRef.current;
				pendingDataRef.current = null;
				writePersistedDraft({
					storage: getBrowserLocalStorage(),
					key: storageKey,
					data: dataToWrite,
					ttlMs,
				});
			}, debounceMs);
		},
		[debounceMs, enabled, initialData, isEmpty, isEqual, storageKey, ttlMs],
	);

	const discardDraft = useCallback(() => {
		clearDraft();
		onDiscard?.(initialData);
	}, [clearDraft, initialData, onDiscard]);

	const restoredDraft =
		enabled && restoredState.key === storageKey ? restoredState.draft : null;

	return {
		storageKey,
		restoredDraft,
		isRestored: restoredDraft !== null,
		saveDraft,
		clearDraft,
		discardDraft,
	};
}
