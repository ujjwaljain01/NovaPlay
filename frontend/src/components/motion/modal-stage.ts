const STAGE_ATTR = 'data-modal-stage';
const STAGE_ORIGIN_Y_VAR = '--modal-stage-origin-y';
const STAGE_ORIGIN_X_VAR = '--modal-stage-origin-x';

let activeDialogCount = 0;

function updateStageOrigin() {
	if (typeof window === 'undefined' || typeof document === 'undefined') {
		return;
	}
	const root = document.documentElement;
	const viewportCenterX = Math.round(window.innerWidth / 2);
	const viewportCenterY = Math.round(window.scrollY + window.innerHeight / 2);
	root.style.setProperty(STAGE_ORIGIN_X_VAR, `${viewportCenterX}px`);
	root.style.setProperty(STAGE_ORIGIN_Y_VAR, `${viewportCenterY}px`);

	const stageElements = document.querySelectorAll<HTMLElement>('[data-modal-stage-surface]');
	for (const el of stageElements) {
		const rect = el.getBoundingClientRect();
		const localCenterX = Math.round(window.innerWidth / 2 - rect.left);
		const localCenterY = Math.round(window.innerHeight / 2 - rect.top);
		el.style.setProperty(STAGE_ORIGIN_X_VAR, `${localCenterX}px`);
		el.style.setProperty(STAGE_ORIGIN_Y_VAR, `${localCenterY}px`);
	}
}

/**
 * Computes the next active dialog count and state safely.
 * Pure helper exported for unit tests.
 */
export function nextModalStageState(
	currentCount: number,
	delta: 1 | -1,
): { count: number; isActive: boolean } {
	const count = Math.max(0, currentCount + delta);
	return { count, isActive: count > 0 };
}

/**
 * Tracks mounted open dialogs with a reference counter so stacked dialogs keep
 * the background stage recessed until the final dialog begins closing.
 */
export function acquireModalStage(): () => void {
	if (typeof document === 'undefined') {
		return () => {};
	}

	const next = nextModalStageState(activeDialogCount, 1);
	activeDialogCount = next.count;

	if (activeDialogCount === 1) {
		updateStageOrigin();
		document.documentElement.setAttribute(STAGE_ATTR, 'active');
	}

	let released = false;
	return () => {
		if (released) return;
		released = true;
		const after = nextModalStageState(activeDialogCount, -1);
		activeDialogCount = after.count;
		if (!after.isActive) {
			document.documentElement.removeAttribute(STAGE_ATTR);
		}
	};
}

export function getActiveModalStageCount(): number {
	return activeDialogCount;
}
