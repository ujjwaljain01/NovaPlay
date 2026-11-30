import type { QueryClient } from '@tanstack/react-query';

const AUTH_STORAGE_KEY_PATTERN = /(auth|token|user|session)/i;

export interface StorageLike {
	length: number;
	key(index: number): string | null;
	removeItem(key: string): void;
	clear?(): void;
}

/**
 * Clears auth-scoped keys from localStorage while preserving UI preferences
 * (theme, sidebar layout, playback settings), and clears sessionStorage.
 */
export function clearPersistedAuthStorage(
	localStorageRef: StorageLike | undefined = typeof window !== 'undefined'
		? window.localStorage
		: undefined,
	sessionStorageRef: StorageLike | undefined = typeof window !== 'undefined'
		? window.sessionStorage
		: undefined,
): void {
	if (localStorageRef) {
		const keysToRemove: string[] = [];
		for (let i = 0; i < localStorageRef.length; i += 1) {
			const key = localStorageRef.key(i);
			if (key && AUTH_STORAGE_KEY_PATTERN.test(key)) {
				keysToRemove.push(key);
			}
		}
		for (const key of keysToRemove) {
			localStorageRef.removeItem(key);
		}
	}

	if (sessionStorageRef?.clear) {
		sessionStorageRef.clear();
	}
}

export interface SignOutCleanupDeps {
	clearAuthStore: () => void;
	queryClient: Pick<QueryClient, 'cancelQueries' | 'clear'>;
	localStorageRef?: StorageLike;
	sessionStorageRef?: StorageLike;
}

/**
 * Resets auth store, cancels/clears all cached queries, and purges persisted auth storage.
 */
export async function performSignOutCleanup({
	clearAuthStore,
	queryClient,
	localStorageRef,
	sessionStorageRef,
}: SignOutCleanupDeps): Promise<void> {
	clearAuthStore();
	clearPersistedAuthStorage(localStorageRef, sessionStorageRef);
	await queryClient.cancelQueries();
	queryClient.clear();
}
