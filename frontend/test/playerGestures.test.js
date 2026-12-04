import test from 'node:test';
import assert from 'node:assert/strict';
import {
	advanceSeekAccumulation,
	classifyGestureZone,
	computeClampedSeekTime,
	exceedsMoveTolerance,
	isInteractivePlayerTarget,
	PLAYER_SEEK_ACCUMULATION_WINDOW_MS,
	shouldPreventGestureContextMenu,
} from '../src/features/videos/utils/player-gestures.ts';

test('classifyGestureZone partitions left 30%, center 40%, and right 30%', () => {
	assert.equal(classifyGestureZone(10, 0, 1000), 'left');
	assert.equal(classifyGestureZone(299, 0, 1000), 'left');
	assert.equal(classifyGestureZone(300, 0, 1000), 'center');
	assert.equal(classifyGestureZone(500, 0, 1000), 'center');
	assert.equal(classifyGestureZone(700, 0, 1000), 'center');
	assert.equal(classifyGestureZone(701, 0, 1000), 'right');
	assert.equal(classifyGestureZone(990, 0, 1000), 'right');
	assert.equal(classifyGestureZone(100, 0, 0), 'center');
});

test('computeClampedSeekTime clamps to [0, duration] and handles non-finite duration', () => {
	assert.equal(computeClampedSeekTime(5, -10, 120), 0);
	assert.equal(computeClampedSeekTime(25, -10, 120), 15);
	assert.equal(computeClampedSeekTime(115, 10, 120), 120);
	assert.equal(computeClampedSeekTime(30, 10, Number.NaN), 40);
	assert.equal(computeClampedSeekTime(4, -10, Number.NaN), 0);
});

test('advanceSeekAccumulation accumulates rapid same-zone taps and resets on opposite zone or timeout', () => {
	const initial = { zone: null, seconds: 0, lastSeekAt: 0 };

	const firstLeft = advanceSeekAccumulation(initial, 'left', 1000);
	assert.deepEqual(firstLeft, {
		zone: 'left',
		seconds: 10,
		lastSeekAt: 1000,
		deltaSeconds: -10,
		direction: 'backward',
	});

	const secondLeft = advanceSeekAccumulation(firstLeft, 'left', 1300);
	assert.deepEqual(secondLeft, {
		zone: 'left',
		seconds: 20,
		lastSeekAt: 1300,
		deltaSeconds: -10,
		direction: 'backward',
	});

	const thirdLeft = advanceSeekAccumulation(secondLeft, 'left', 1550);
	assert.equal(thirdLeft.seconds, 30);
	assert.equal(thirdLeft.direction, 'backward');

	// Opposite zone resets immediately to 10s
	const switchedRight = advanceSeekAccumulation(thirdLeft, 'right', 1700);
	assert.deepEqual(switchedRight, {
		zone: 'right',
		seconds: 10,
		lastSeekAt: 1700,
		deltaSeconds: 10,
		direction: 'forward',
	});

	// Expired window resets back to 10s
	const expiredRight = advanceSeekAccumulation(
		switchedRight,
		'right',
		1700 + PLAYER_SEEK_ACCUMULATION_WINDOW_MS + 1,
	);
	assert.equal(expiredRight.seconds, 10);
});

test('exceedsMoveTolerance detects drag beyond 10px threshold', () => {
	assert.equal(exceedsMoveTolerance(100, 100, 106, 108), false); // hypot = 10
	assert.equal(exceedsMoveTolerance(100, 100, 107, 108), true); // hypot > 10
});

test('isInteractivePlayerTarget excludes controls, sliders, menus, and opted-out elements', () => {
	assert.equal(isInteractivePlayerTarget(null), false);
	assert.equal(
		isInteractivePlayerTarget({
			closest: (selector) => (selector.includes('.vds-slider') ? {} : null),
		}),
		true,
	);
	assert.equal(
		isInteractivePlayerTarget({
			closest: () => null,
		}),
		false,
	);
});

test('shouldPreventGestureContextMenu blocks touch/hold context menus while preserving desktop right-click', () => {
	assert.equal(
		shouldPreventGestureContextMenu({
			isInteractiveTarget: true,
			pointerType: 'touch',
			holdActivated: true,
			recentlyHeld: true,
		}),
		false,
	);
	assert.equal(
		shouldPreventGestureContextMenu({
			isInteractiveTarget: false,
			pointerType: 'mouse',
			holdActivated: false,
			recentlyHeld: false,
		}),
		false,
	);
	assert.equal(
		shouldPreventGestureContextMenu({
			isInteractiveTarget: false,
			pointerType: 'touch',
			holdActivated: false,
			recentlyHeld: false,
		}),
		true,
	);
	assert.equal(
		shouldPreventGestureContextMenu({
			isInteractiveTarget: false,
			pointerType: 'mouse',
			holdActivated: true,
			recentlyHeld: false,
		}),
		true,
	);
	assert.equal(
		shouldPreventGestureContextMenu({
			isInteractiveTarget: false,
			pointerType: 'mouse',
			holdActivated: false,
			recentlyHeld: true,
		}),
		true,
	);
});
