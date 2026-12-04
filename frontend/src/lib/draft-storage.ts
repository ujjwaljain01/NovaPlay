export const DRAFT_KEY_PREFIX = 'novaplay:draft:v1';
export const DEFAULT_DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const DEFAULT_DRAFT_DEBOUNCE_MS = 350;

export interface PersistedDraftEnvelope<T> {
	version: 1;
	updatedAt: number;
	expiresAt: number;
	data: T;
}

export interface DraftKeyParts {
	flow: string;
	entityId: string;
	userId?: string;
}

export interface StorageLike {
	getItem: (key: string) => string | null;
	setItem: (key: string, value: string) => void;
	removeItem: (key: string) => void;
}

function sanitizeSegment(value: string): string {
	return value.trim().replace(/[:\s]+/g, '_') || 'default';
}

export function buildDraftStorageKey({
	flow,
	entityId,
	userId,
}: DraftKeyParts): string {
	const safeFlow = sanitizeSegment(flow);
	const safeEntity = sanitizeSegment(entityId);
	const safeUser = sanitizeSegment(userId || 'anon');
	return `${DRAFT_KEY_PREFIX}:${safeFlow}:${safeEntity}:${safeUser}`;
}

export function getBrowserLocalStorage(): StorageLike | null {
	try {
		if (typeof window === 'undefined' || !window.localStorage) {
			return null;
		}
		return window.localStorage;
	} catch {
		return null;
	}
}

export function readPersistedDraft<T>({
	storage,
	key,
	now = () => Date.now(),
	validate,
}: {
	storage: StorageLike | null;
	key: string;
	now?: () => number;
	validate?: (value: unknown) => value is T;
}): T | null {
	if (!storage || !key) return null;
	try {
		const raw = storage.getItem(key);
		if (!raw) return null;
		const parsed = JSON.parse(raw) as Partial<PersistedDraftEnvelope<unknown>>;
		if (
			!parsed ||
			typeof parsed !== 'object' ||
			parsed.version !== 1 ||
			typeof parsed.expiresAt !== 'number' ||
			parsed.expiresAt <= now() ||
			!('data' in parsed)
		) {
			storage.removeItem(key);
			return null;
		}
		if (validate && !validate(parsed.data)) {
			storage.removeItem(key);
			return null;
		}
		return parsed.data as T;
	} catch {
		try {
			storage.removeItem(key);
		} catch {
			// Ignore storage cleanup errors
		}
		return null;
	}
}

export function writePersistedDraft<T>({
	storage,
	key,
	data,
	now = () => Date.now(),
	ttlMs = DEFAULT_DRAFT_TTL_MS,
}: {
	storage: StorageLike | null;
	key: string;
	data: T;
	now?: () => number;
	ttlMs?: number;
}): boolean {
	if (!storage || !key) return false;
	try {
		const timestamp = now();
		const envelope: PersistedDraftEnvelope<T> = {
			version: 1,
			updatedAt: timestamp,
			expiresAt: timestamp + ttlMs,
			data,
		};
		storage.setItem(key, JSON.stringify(envelope));
		return true;
	} catch {
		return false;
	}
}

export function removePersistedDraft({
	storage,
	key,
}: {
	storage: StorageLike | null;
	key: string;
}): void {
	if (!storage || !key) return;
	try {
		storage.removeItem(key);
	} catch {
		// Ignore storage cleanup errors
	}
}
