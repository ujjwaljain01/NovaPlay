export const DEFAULT_UNDO_WINDOW_MS = 5000;

export interface ScheduleUndoDeleteInput {
	key: string;
	delayMs?: number;
	applyOptimistic: () => void;
	restore: () => void;
	commit: () => Promise<unknown>;
	flushOnUnload?: () => void;
	invalidate?: () => void;
	onCommitError?: (error: unknown) => void;
	showToast: (controls: { onUndo: () => void; duration: number }) => string | number;
	onUndo?: (toastId: string | number) => void;
}

interface PendingDeleteEntry {
	key: string;
	timerId: ReturnType<typeof setTimeout>;
	restore: () => void;
	commit: () => Promise<unknown>;
	flushOnUnload?: () => void;
	invalidate?: () => void;
	onCommitError?: (error: unknown) => void;
	onUndo?: (toastId: string | number) => void;
	toastId: string | number;
}

export interface UndoDeleteTimers {
	setTimeout: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
	clearTimeout: (id: ReturnType<typeof setTimeout>) => void;
}

export function createUndoDeleteRegistry(
	timers: UndoDeleteTimers = {
		setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
		clearTimeout: (id) => globalThis.clearTimeout(id),
	},
) {
	const pending = new Map<string, PendingDeleteEntry>();

	const executeCommit = async (entry: PendingDeleteEntry) => {
		try {
			await entry.commit();
		} catch (error) {
			entry.restore();
			entry.onCommitError?.(error);
		} finally {
			entry.invalidate?.();
		}
	};

	const schedule = (input: ScheduleUndoDeleteInput): boolean => {
		if (pending.has(input.key)) {
			return false;
		}

		const delayMs = input.delayMs ?? DEFAULT_UNDO_WINDOW_MS;
		input.applyOptimistic();

		const timerId = timers.setTimeout(() => {
			const entry = pending.get(input.key);
			if (!entry) return;
			pending.delete(input.key);
			void executeCommit(entry);
		}, delayMs);

		const toastId = input.showToast({
			duration: delayMs,
			onUndo: () => {
				undo(input.key);
			},
		});

		pending.set(input.key, {
			key: input.key,
			timerId,
			restore: input.restore,
			commit: input.commit,
			flushOnUnload: input.flushOnUnload,
			invalidate: input.invalidate,
			onCommitError: input.onCommitError,
			onUndo: input.onUndo,
			toastId,
		});

		return true;
	};

	const undo = (key: string): boolean => {
		const entry = pending.get(key);
		if (!entry) return false;
		timers.clearTimeout(entry.timerId);
		pending.delete(key);
		entry.restore();
		entry.onUndo?.(entry.toastId);
		return true;
	};

	const flushAllOnUnload = (): number => {
		const entries = Array.from(pending.values());
		pending.clear();
		for (const entry of entries) {
			timers.clearTimeout(entry.timerId);
			if (entry.flushOnUnload) {
				entry.flushOnUnload();
			} else {
				void entry.commit().catch(() => {});
			}
		}
		return entries.length;
	};

	const flushAllAsync = async (): Promise<void> => {
		const entries = Array.from(pending.values());
		pending.clear();
		await Promise.all(
			entries.map((entry) => {
				timers.clearTimeout(entry.timerId);
				return executeCommit(entry);
			}),
		);
	};

	const getPendingCount = () => pending.size;
	const hasPending = (key: string) => pending.has(key);

	return {
		schedule,
		undo,
		flushAllOnUnload,
		flushAllAsync,
		getPendingCount,
		hasPending,
	};
}
