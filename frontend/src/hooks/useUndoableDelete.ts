import { useCallback } from 'react';
import { toast } from 'sonner';
import { apiClient } from '@/api';
import { assertOnlineForMutation } from '@/hooks/useNetworkStatus';
import { isOfflineMutationError } from '@/lib/network-status';
import {
	createUndoDeleteRegistry,
	DEFAULT_UNDO_WINDOW_MS,
} from '@/lib/undo-delete-registry';

export const undoDeleteRegistry = createUndoDeleteRegistry();

let unloadListenerRegistered = false;

function ensureUnloadFlushListener() {
	if (unloadListenerRegistered || typeof window === 'undefined') return;
	unloadListenerRegistered = true;
	window.addEventListener('pagehide', () => {
		undoDeleteRegistry.flushAllOnUnload();
	});
}

export function buildKeepaliveApiUrl(endpointPath: string): string {
	const base = (apiClient.defaults.baseURL ?? '/api/v1').replace(/\/+$/, '');
	const path = endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`;
	return `${base}${path}`;
}

export function dispatchKeepaliveDelete(
	endpointPath: string,
	method: 'DELETE' | 'PATCH' = 'DELETE',
) {
	if (typeof fetch === 'undefined') return;
	const url = buildKeepaliveApiUrl(endpointPath);
	void fetch(url, {
		method,
		credentials: 'include',
		keepalive: true,
		headers: {
			'Content-Type': 'application/json',
		},
	}).catch(() => {});
}

export interface ScheduleUndoDeleteParams {
	key: string;
	toastMessage: string;
	undoToastMessage?: string;
	errorToastMessage: string;
	delayMs?: number;
	applyOptimistic: () => void;
	restore: () => void;
	commit: () => Promise<unknown>;
	flushOnUnload?: () => void;
	invalidate?: () => void;
	onUndoRestore?: () => void;
}

export function useUndoableDelete() {
	ensureUnloadFlushListener();

	const scheduleDelete = useCallback((params: ScheduleUndoDeleteParams) => {
		try {
			assertOnlineForMutation();
		} catch (error) {
			if (isOfflineMutationError(error)) {
				return false;
			}
			throw error;
		}

		return undoDeleteRegistry.schedule({
			key: params.key,
			delayMs: params.delayMs ?? DEFAULT_UNDO_WINDOW_MS,
			applyOptimistic: params.applyOptimistic,
			restore: params.restore,
			commit: params.commit,
			flushOnUnload: params.flushOnUnload,
			invalidate: params.invalidate,
			showToast: ({ onUndo, duration }) =>
				toast(params.toastMessage, {
					duration,
					action: {
						label: 'Undo',
						onClick: onUndo,
					},
				}),
			onUndo: (toastId) => {
				toast.dismiss(toastId);
				params.onUndoRestore?.();
				toast.info(params.undoToastMessage ?? 'Action undone');
			},
			onCommitError: (error) => {
				const message =
					error &&
					typeof error === 'object' &&
					'response' in error &&
					(error as { response?: { data?: { message?: string } } }).response
						?.data?.message
						? (error as { response: { data: { message: string } } }).response
								.data.message
						: error instanceof Error
							? error.message
							: params.errorToastMessage;
				toast.error(message || params.errorToastMessage);
			},
		});
	}, []);

	return { scheduleDelete };
}
