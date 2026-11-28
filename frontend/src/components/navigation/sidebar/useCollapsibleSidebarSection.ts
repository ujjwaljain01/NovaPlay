import { useCallback, useState } from 'react';
import type { PointerEvent } from 'react';

import {
	INITIAL_COLLAPSIBLE_SECTION_STATE,
	isCollapsibleSectionOpen,
	onCollapsibleHeaderPointerEnter,
	onCollapsibleHeaderToggleClick,
	onCollapsibleSectionMouseLeave,
} from './collapsible-section-state';

const canHoverExpandOnDevice = (): boolean => {
	if (
		typeof window === 'undefined' ||
		typeof window.matchMedia !== 'function'
	) {
		return true;
	}
	return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
};

export function useCollapsibleSidebarSection(enableHoverExpand: boolean) {
	const [state, setState] = useState(INITIAL_COLLAPSIBLE_SECTION_STATE);

	const isOpen = isCollapsibleSectionOpen(state, enableHoverExpand);

	const handleHeaderPointerEnter = useCallback(
		(event: PointerEvent<HTMLElement>) => {
			if (!enableHoverExpand || !canHoverExpandOnDevice()) {
				return;
			}
			setState((prev) =>
				onCollapsibleHeaderPointerEnter(prev, {
					enableHoverExpand: true,
					pointerType: event.pointerType,
				}),
			);
		},
		[enableHoverExpand],
	);

	const handleSectionMouseLeave = useCallback(() => {
		setState((prev) => onCollapsibleSectionMouseLeave(prev));
	}, []);

	const handleToggleClick = useCallback(() => {
		setState((prev) => onCollapsibleHeaderToggleClick(prev));
	}, []);

	return {
		isOpen,
		handleHeaderPointerEnter,
		handleSectionMouseLeave,
		handleToggleClick,
	};
}
