export interface CollapsibleSectionState {
	pinnedOpen: boolean;
	hovered: boolean;
	suppressHoverUntilLeave: boolean;
}

export const INITIAL_COLLAPSIBLE_SECTION_STATE: CollapsibleSectionState = {
	pinnedOpen: false,
	hovered: false,
	suppressHoverUntilLeave: false,
};

export function isCollapsibleSectionOpen(
	state: CollapsibleSectionState,
	enableHoverExpand = true,
): boolean {
	return (
		state.pinnedOpen ||
		(enableHoverExpand && state.hovered && !state.suppressHoverUntilLeave)
	);
}

export function onCollapsibleHeaderPointerEnter(
	state: CollapsibleSectionState,
	options: { enableHoverExpand: boolean; pointerType?: string },
): CollapsibleSectionState {
	if (!options.enableHoverExpand) {
		return state;
	}
	if (options.pointerType && options.pointerType !== 'mouse') {
		return state;
	}
	if (state.hovered) {
		return state;
	}
	return {
		...state,
		hovered: true,
	};
}

export function onCollapsibleSectionMouseLeave(
	state: CollapsibleSectionState,
): CollapsibleSectionState {
	if (!state.hovered && !state.suppressHoverUntilLeave) {
		return state;
	}
	return {
		...state,
		hovered: false,
		suppressHoverUntilLeave: false,
	};
}

export function onCollapsibleHeaderToggleClick(
	state: CollapsibleSectionState,
): CollapsibleSectionState {
	if (!state.pinnedOpen) {
		return {
			...state,
			pinnedOpen: true,
			suppressHoverUntilLeave: false,
		};
	}

	return {
		...state,
		pinnedOpen: false,
		suppressHoverUntilLeave: state.hovered,
	};
}
