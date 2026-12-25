import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
	computeActionProgress,
	computeSwipeOffset,
	computeSwipePeekDistance,
	isHorizontalSwipeLock,
	isSwipePeekRowVisible,
	shouldOpenSwipeTray,
	SWIPE_PEEK_MAX_PX,
} from '../src/components/motion/swipe-action.utils.ts';
import {
	filterAndSortStudioVideos,
	getStudioVideoStatusFilterLabel,
} from '../src/features/studio/utils/studio-videos.utils.ts';

test('isHorizontalSwipeLock requires threshold distance and clear horizontal dominance', () => {
	assert.equal(isHorizontalSwipeLock(4, 0), false);
	assert.equal(isHorizontalSwipeLock(-12, 12), false);
	assert.equal(isHorizontalSwipeLock(2, 20), false);
	assert.equal(isHorizontalSwipeLock(-14, 4), true);
	assert.equal(isHorizontalSwipeLock(16, -6), true);
});

test('computeSwipeOffset clamps left travel with rubber-band resistance past edges', () => {
	const trayWidth = 152;
	assert.equal(computeSwipeOffset({ deltaX: -60, startOffset: 0, trayWidth }), -60);

	const overLeft = computeSwipeOffset({ deltaX: -240, startOffset: 0, trayWidth });
	assert.ok(overLeft < -trayWidth);
	assert.ok(overLeft > -trayWidth - 40);

	const overRight = computeSwipeOffset({ deltaX: 80, startOffset: 0, trayWidth });
	assert.ok(overRight > 0);
	assert.ok(overRight < 15);
});

test('shouldOpenSwipeTray snaps based on flick velocity and open ratio', () => {
	const trayWidth = 152;
	assert.equal(shouldOpenSwipeTray({ offset: -20, velocityX: -0.6, trayWidth }), true);
	assert.equal(shouldOpenSwipeTray({ offset: -140, velocityX: 0.6, trayWidth }), false);
	assert.equal(shouldOpenSwipeTray({ offset: -80, velocityX: 0, trayWidth }), true);
	assert.equal(shouldOpenSwipeTray({ offset: -40, velocityX: 0, trayWidth }), false);
});

test('computeActionProgress clamps normalized reveal progress to [0, 1]', () => {
	assert.equal(computeActionProgress(10, 152), 0);
	assert.equal(computeActionProgress(0, 152), 0);
	assert.equal(computeActionProgress(-76, 152), 0.5);
	assert.equal(computeActionProgress(-220, 152), 1);
});

test('computeSwipePeekDistance returns bounded preview distance for first-load rubber-band hint', () => {
	assert.equal(computeSwipePeekDistance(0), 0);
	assert.equal(computeSwipePeekDistance(76), 47);
	assert.equal(computeSwipePeekDistance(152), SWIPE_PEEK_MAX_PX);
	assert.equal(computeSwipePeekDistance(240), SWIPE_PEEK_MAX_PX);
});

test('playlist video pages gate delete on edit state and wire swipe-left actions', () => {
	const detailSource = readFileSync(
		new URL('../src/pages/PlaylistDetailPage.tsx', import.meta.url),
		'utf8',
	);
	const watchLaterSource = readFileSync(
		new URL('../src/pages/WatchLaterPage.tsx', import.meta.url),
		'utf8',
	);
	const listSource = readFileSync(
		new URL('../src/features/playlist/components/PlaylistVideoList.tsx', import.meta.url),
		'utf8',
	);
	const rowSource = readFileSync(
		new URL('../src/features/playlist/components/PlaylistVideoRow.tsx', import.meta.url),
		'utf8',
	);

	assert.match(detailSource, /onRemove=\{\s*isOwner && isEditing \? handleRemoveVideo : undefined/);
	assert.match(detailSource, /onStartEdit=\{\s*isOwner && !isEditing \? handleStartEdit : undefined/);
	assert.match(watchLaterSource, /onRemove=\{\s*isOwner && isEditing \? handleRemoveVideo : undefined/);
	assert.match(watchLaterSource, /onStartEdit=\{\s*isOwner && !isEditing \? handleStartEdit : undefined/);
	assert.match(listSource, /<SwipeActionRow/);
	assert.match(listSource, /openSwipeId/);
	assert.match(listSource, /playPeekHint=/);
	assert.match(listSource, /peekConsumed/);
	assert.match(listSource, /disabled=\{isLifted \|\| isAnyDragging\}/);
	assert.match(rowSource, /data-drag-handle="true"/);
	assert.match(rowSource, /data-no-swipe="true"/);
	assert.equal(rowSource.includes('<TrashIcon'), false);
});

test('isSwipePeekRowVisible triggers peek only once row enters viewport meaningfully', () => {
	assert.equal(
		isSwipePeekRowVisible({ isIntersecting: false, intersectionRatio: 0.5 }),
		false,
	);
	assert.equal(
		isSwipePeekRowVisible({ isIntersecting: true, intersectionRatio: 0.1 }),
		false,
	);
	assert.equal(
		isSwipePeekRowVisible({ isIntersecting: true, intersectionRatio: 0.25 }),
		true,
	);
	assert.equal(
		isSwipePeekRowVisible({ isIntersecting: true, intersectionRatio: 0.8 }),
		true,
	);
	// Very tall row occupying enough of a short viewport still triggers
	assert.equal(
		isSwipePeekRowVisible({
			isIntersecting: true,
			intersectionRatio: 0.15,
			intersectionHeight: 400,
			rootHeight: 700,
			boundingHeight: 2600,
		}),
		true,
	);
	assert.equal(
		isSwipePeekRowVisible({
			isIntersecting: true,
			intersectionRatio: 0.15,
			intersectionHeight: 120,
			rootHeight: 700,
			boundingHeight: 2600,
		}),
		false,
	);
});

test('SwipeActionRow gates peek hint on IntersectionObserver viewport visibility', () => {
	const swipeRowSource = readFileSync(
		new URL('../src/components/motion/SwipeActionRow.tsx', import.meta.url),
		'utf8',
	);

	assert.match(swipeRowSource, /IntersectionObserver/);
	assert.match(swipeRowSource, /isSwipePeekRowVisible/);
	assert.match(swipeRowSource, /!isInViewport/);
	assert.match(swipeRowSource, /clearPeekDelayTimer/);
});

test('filterAndSortStudioVideos filters by visibility and processing status and sorts accurately', () => {
	const now = Date.parse('2026-12-25T12:00:00.000Z');
	const videos = [
		{
			_id: 'v1',
			title: 'Ready Public Old Popular',
			description: '',
			availableResolutions: [],
			duration: 120,
			views: 5000,
			isPublished: true,
			status: 'READY',
			createdAt: '2026-12-01T12:00:00.000Z',
			likeCount: 10,
			commentCount: 2,
		},
		{
			_id: 'v2',
			title: 'Processing Private New',
			description: '',
			availableResolutions: [],
			duration: 90,
			views: 20,
			isPublished: false,
			status: 'PROCESSING',
			createdAt: '2026-12-25T10:00:00.000Z',
			likeCount: 1,
			commentCount: 0,
		},
		{
			_id: 'v3',
			title: 'Failed Public Mid',
			description: '',
			availableResolutions: [],
			duration: 60,
			views: 300,
			isPublished: true,
			status: 'FAILED',
			createdAt: '2026-12-24T12:00:00.000Z',
			likeCount: 3,
			commentCount: 1,
		},
		{
			_id: 'v4',
			title: 'Queued Private',
			description: '',
			availableResolutions: [],
			duration: 45,
			views: 0,
			isPublished: false,
			status: 'QUEUED',
			createdAt: '2026-12-25T11:00:00.000Z',
			likeCount: 0,
			commentCount: 0,
		},
	];

	assert.equal(getStudioVideoStatusFilterLabel('all'), 'All statuses');
	assert.equal(getStudioVideoStatusFilterLabel('processing'), 'Processing');

	assert.deepEqual(
		filterAndSortStudioVideos(videos, {
			visibility: 'all',
			status: 'all',
			sortBy: 'latest',
		}).map((v) => v._id),
		['v4', 'v2', 'v3', 'v1'],
	);
	assert.deepEqual(
		filterAndSortStudioVideos(videos, {
			visibility: 'public',
			status: 'all',
			sortBy: 'most-viewed',
		}).map((v) => v._id),
		['v1', 'v3'],
	);
	assert.deepEqual(
		filterAndSortStudioVideos(videos, {
			visibility: 'private',
			status: 'processing',
			sortBy: 'latest',
		}).map((v) => v._id),
		['v4', 'v2'],
	);
	assert.deepEqual(
		filterAndSortStudioVideos(videos, {
			visibility: 'all',
			status: 'failed',
			sortBy: 'latest',
		}).map((v) => v._id),
		['v3'],
	);
	assert.deepEqual(
		filterAndSortStudioVideos(videos, {
			visibility: 'all',
			status: 'ready',
			sortBy: 'trending',
			trendingReferenceTime: now,
		}).map((v) => v._id),
		['v1'],
	);
});

test('StudioVideosTable and StudioTweetsManager expose unified swipe-left actions with peek hints and video filters', () => {
	const studioTableSource = readFileSync(
		new URL('../src/features/studio/components/StudioVideosTable.tsx', import.meta.url),
		'utf8',
	);
	const studioTweetsSource = readFileSync(
		new URL('../src/features/studio/components/StudioTweetsManager.tsx', import.meta.url),
		'utf8',
	);

	assert.match(studioTableSource, /<SwipeActionRow/);
	assert.match(studioTableSource, /openSwipeId/);
	assert.match(studioTableSource, /playPeekHint=\{index === 0 && !peekConsumed\}/);
	assert.doesNotMatch(studioTableSource, /<table\b/);
	assert.match(studioTableSource, /export \{ StudioVideosTable as StudioVideosManager \}/);
	assert.match(studioTableSource, /id: 'retry'/);
	assert.match(studioTableSource, /id: 'edit'/);
	assert.match(studioTableSource, /id: 'delete'/);
	assert.match(studioTableSource, /Filter videos by visibility/);
	assert.match(studioTableSource, /Processing status options/);
	assert.match(studioTableSource, /Sort creator videos/);
	assert.match(studioTableSource, /No videos match these filters/);
	assert.match(studioTableSource, /Swipe left on a video to reveal actions/);

	assert.match(studioTweetsSource, /<SwipeActionRow/);
	assert.match(studioTweetsSource, /openSwipeId/);
	assert.match(studioTweetsSource, /playPeekHint=\{\s*index === 0 &&\s*!peekConsumed &&\s*!isEditing\s*\}/);
	assert.match(studioTweetsSource, /id: 'edit'/);
	assert.match(studioTweetsSource, /id: 'delete'/);
	assert.match(studioTweetsSource, /disabled=\{isEditing\}/);
	assert.match(studioTweetsSource, /Swipe left on a tweet to reveal actions/);
});
