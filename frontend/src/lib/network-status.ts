export const OFFLINE_MUTATION_ERROR_MESSAGE =
	"You're offline. Reconnect to save changes.";

export class OfflineMutationError extends Error {
	readonly isOffline = true;

	constructor(message = OFFLINE_MUTATION_ERROR_MESSAGE) {
		super(message);
		this.name = 'OfflineMutationError';
	}
}

export function isOfflineMutationError(
	error: unknown,
): error is OfflineMutationError {
	return (
		error instanceof OfflineMutationError ||
		(typeof error === 'object' &&
			error !== null &&
			'isOffline' in error &&
			(error as { isOffline?: unknown }).isOffline === true)
	);
}

export function getNavigatorOnlineStatus(
	nav: Pick<Navigator, 'onLine'> | undefined = typeof navigator !== 'undefined'
		? navigator
		: undefined,
): boolean {
	if (!nav || typeof nav.onLine !== 'boolean') {
		return true;
	}
	return nav.onLine;
}

export interface NetworkEventTarget {
	addEventListener: (type: 'online' | 'offline', listener: () => void) => void;
	removeEventListener: (
		type: 'online' | 'offline',
		listener: () => void,
	) => void;
}

export interface NetworkStatusControllerOptions {
	getOnline?: () => boolean;
	eventTarget?: NetworkEventTarget | null;
	onStatusChange?: (isOnline: boolean) => void;
	onReconnect?: () => void;
}

export interface NetworkStatusSnapshot {
	isOnline: boolean;
	wasOffline: boolean;
}

export function createNetworkStatusController(
	options: NetworkStatusControllerOptions = {},
) {
	const getOnline = options.getOnline ?? (() => getNavigatorOnlineStatus());
	const eventTarget =
		options.eventTarget !== undefined
			? options.eventTarget
			: typeof window !== 'undefined'
				? window
				: null;

	let isOnline = getOnline();
	let wasOffline = !isOnline;
	const listeners = new Set<() => void>();
	let snapshot: NetworkStatusSnapshot = { isOnline, wasOffline };
	let started = false;

	const emit = () => {
		snapshot = { isOnline, wasOffline };
		for (const listener of listeners) {
			listener();
		}
	};

	const setStatus = (nextOnline: boolean) => {
		if (nextOnline === isOnline) return;
		const previouslyOnline = isOnline;
		isOnline = nextOnline;
		if (!nextOnline) {
			wasOffline = true;
		}
		options.onStatusChange?.(nextOnline);
		emit();

		if (!previouslyOnline && nextOnline && wasOffline) {
			options.onReconnect?.();
		}
	};

	const handleOnline = () => setStatus(true);
	const handleOffline = () => setStatus(false);

	const start = () => {
		if (started || !eventTarget) return;
		started = true;
		const current = getOnline();
		if (current !== isOnline) {
			setStatus(current);
		} else {
			options.onStatusChange?.(isOnline);
		}
		eventTarget.addEventListener('online', handleOnline);
		eventTarget.addEventListener('offline', handleOffline);
	};

	const stop = () => {
		if (!started || !eventTarget) return;
		started = false;
		eventTarget.removeEventListener('online', handleOnline);
		eventTarget.removeEventListener('offline', handleOffline);
	};

	const subscribe = (listener: () => void) => {
		start();
		listeners.add(listener);
		return () => {
			listeners.delete(listener);
		};
	};

	const getSnapshot = (): NetworkStatusSnapshot => snapshot;

	return {
		start,
		stop,
		subscribe,
		getSnapshot,
		isOnline: () => isOnline,
		setStatus,
	};
}

export function assertOnline(isOnline: boolean): void {
	if (!isOnline) {
		throw new OfflineMutationError();
	}
}
