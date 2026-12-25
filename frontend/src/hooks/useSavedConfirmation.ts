import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Duration (ms) to keep transient edit forms/dialogs visible after saving
 * so the green transition, check draw, and pulse confirmation are perceptible.
 */
export const SAVE_CONFIRMATION_HOLD_MS = 850;

/**
 * Default duration (ms) before a persistent form's SaveButton resets from
 * "Saved" back to idle so users can make further edits cleanly.
 */
export const SAVE_AUTO_RESET_MS = 2200;

/**
 * Tracks transient saved confirmation state with automatic timeout cleanup.
 * Pass a callback to `triggerSaved` to close inline editors or navigate after
 * the confirmation animation finishes.
 */
export function useSavedConfirmation(holdMs = SAVE_CONFIRMATION_HOLD_MS) {
	const [isSaved, setIsSaved] = useState(false);
	const timerRef = useRef<number | null>(null);

	const clear = useCallback(() => {
		if (timerRef.current !== null) {
			window.clearTimeout(timerRef.current);
			timerRef.current = null;
		}
	}, []);

	useEffect(() => clear, [clear]);

	const triggerSaved = useCallback(
		(onComplete?: () => void) => {
			clear();
			setIsSaved(true);
			timerRef.current = window.setTimeout(() => {
				timerRef.current = null;
				setIsSaved(false);
				onComplete?.();
			}, holdMs);
		},
		[clear, holdMs],
	);

	const resetSaved = useCallback(() => {
		clear();
		setIsSaved(false);
	}, [clear]);

	return { isSaved, triggerSaved, resetSaved };
}
