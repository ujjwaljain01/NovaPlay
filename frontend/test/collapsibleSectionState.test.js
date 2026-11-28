import test from 'node:test';
import assert from 'node:assert/strict';
import {
	INITIAL_COLLAPSIBLE_SECTION_STATE,
	isCollapsibleSectionOpen,
	onCollapsibleHeaderPointerEnter,
	onCollapsibleHeaderToggleClick,
	onCollapsibleSectionMouseLeave,
} from '../src/components/navigation/sidebar/collapsible-section-state.ts';

test('collapsible sidebar section defaults to collapsed on initial render', () => {
	assert.equal(isCollapsibleSectionOpen(INITIAL_COLLAPSIBLE_SECTION_STATE), false);
});

test('desktop mouse hover expands on header enter and collapses on section leave', () => {
	const hovered = onCollapsibleHeaderPointerEnter(
		INITIAL_COLLAPSIBLE_SECTION_STATE,
		{ enableHoverExpand: true, pointerType: 'mouse' },
	);
	assert.equal(isCollapsibleSectionOpen(hovered, true), true);

	const afterLeave = onCollapsibleSectionMouseLeave(hovered);
	assert.equal(isCollapsibleSectionOpen(afterLeave, true), false);
});

test('clicking a hover-expanded header pins it open across pointer leave', () => {
	const hovered = onCollapsibleHeaderPointerEnter(
		INITIAL_COLLAPSIBLE_SECTION_STATE,
		{ enableHoverExpand: true, pointerType: 'mouse' },
	);
	const pinned = onCollapsibleHeaderToggleClick(hovered);
	assert.equal(isCollapsibleSectionOpen(pinned, true), true);

	const afterLeave = onCollapsibleSectionMouseLeave(pinned);
	assert.equal(isCollapsibleSectionOpen(afterLeave, true), true);
});

test('clicking a pinned-open header while hovered collapses immediately and re-arms on leave', () => {
	let state = onCollapsibleHeaderPointerEnter(
		INITIAL_COLLAPSIBLE_SECTION_STATE,
		{ enableHoverExpand: true, pointerType: 'mouse' },
	);
	state = onCollapsibleHeaderToggleClick(state);
	assert.equal(isCollapsibleSectionOpen(state, true), true);

	// Click again while still hovered: collapses immediately
	state = onCollapsibleHeaderToggleClick(state);
	assert.equal(isCollapsibleSectionOpen(state, true), false);

	// Moving cursor within header does not re-open until pointer leaves
	state = onCollapsibleHeaderPointerEnter(state, {
		enableHoverExpand: true,
		pointerType: 'mouse',
	});
	assert.equal(isCollapsibleSectionOpen(state, true), false);

	// Pointer leaves section, then re-enters: hover works again
	state = onCollapsibleSectionMouseLeave(state);
	state = onCollapsibleHeaderPointerEnter(state, {
		enableHoverExpand: true,
		pointerType: 'mouse',
	});
	assert.equal(isCollapsibleSectionOpen(state, true), true);
});

test('mobile and touch pointers ignore hover expansion and toggle cleanly on click', () => {
	const afterTouchEnter = onCollapsibleHeaderPointerEnter(
		INITIAL_COLLAPSIBLE_SECTION_STATE,
		{ enableHoverExpand: true, pointerType: 'touch' },
	);
	assert.equal(isCollapsibleSectionOpen(afterTouchEnter, true), false);

	const afterDisabledHover = onCollapsibleHeaderPointerEnter(
		INITIAL_COLLAPSIBLE_SECTION_STATE,
		{ enableHoverExpand: false, pointerType: 'mouse' },
	);
	assert.equal(isCollapsibleSectionOpen(afterDisabledHover, false), false);

	const opened = onCollapsibleHeaderToggleClick(afterDisabledHover);
	assert.equal(isCollapsibleSectionOpen(opened, false), true);

	const closed = onCollapsibleHeaderToggleClick(opened);
	assert.equal(isCollapsibleSectionOpen(closed, false), false);
});
