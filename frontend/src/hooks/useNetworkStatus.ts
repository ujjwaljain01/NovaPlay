import { useSyncExternalStore } from 'react';
import { onlineManager } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
	createNetworkStatusController,
	OFFLINE_MUTATION_ERROR_MESSAGE,
	OfflineMutationError,
} from '@/lib/network-status';

let reconnectCallback: (() => void) | null = null;

export const networkStatusController = createNetworkStatusController({
	onStatusChange: (isOnline) => {
		onlineManager.setOnline(isOnline);
	},
	onReconnect: () => {
		reconnectCallback?.();
	},
});

export function registerReconnectHandler(handler: (() => void) | null) {
	reconnectCallback = handler;
}

export function isAppOnline(): boolean {
	return networkStatusController.isOnline();
}

/**
 * Verifies network connectivity before applying optimistic cache updates or
 * scheduling reversible deletes. Notifies the user once and throws
 * OfflineMutationError when offline.
 */
export function assertOnlineForMutation(): void {
	if (!isAppOnline()) {
		toast.error(OFFLINE_MUTATION_ERROR_MESSAGE);
		throw new OfflineMutationError(OFFLINE_MUTATION_ERROR_MESSAGE);
	}
}

export function useNetworkStatus() {
	const snapshot = useSyncExternalStore(
		networkStatusController.subscribe,
		networkStatusController.getSnapshot,
		networkStatusController.getSnapshot,
	);

	return snapshot;
}
