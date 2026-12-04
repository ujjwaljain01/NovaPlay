import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
	canReachScrollOffset,
	createScrollPositionRegistry,
	isScrollCancelKey,
	MAX_STORED_SCROLL_ENTRIES,
	startAsyncScrollRestoration,
} from '../src/routes/scroll-restoration.ts';

test('createScrollPositionRegistry persists, updates, and bounds stored offsets by location key', () => {
	const storeData = new Map();
	const storage = {
		getItem: (key) => storeData.get(key) ?? null,
		setItem: (key, value) => storeData.set(key, value),
	};

	const registry = createScrollPositionRegistry(storage);
	registry.set('home-1', 1240.6);
	assert.equal(registry.get('home-1'), 1241);

	const rehydrated = createScrollPositionRegistry(storage);
	assert.equal(rehydrated.get('home-1'), 1241);

	for (let i = 0; i < MAX_STORED_SCROLL_ENTRIES + 10; i += 1) {
		registry.set(`key-${i}`, i * 10);
	}
	assert.equal(registry.size(), MAX_STORED_SCROLL_ENTRIES);
});

test('canReachScrollOffset checks whether document height accommodates saved scrollY', () => {
	assert.equal(canReachScrollOffset(0, 500, 800), true);
	assert.equal(canReachScrollOffset(1200, 1500, 800), false);
	assert.equal(canReachScrollOffset(1200, 2000, 800), true);
	assert.equal(canReachScrollOffset(1200, 1998, 800), true);
});

test('startAsyncScrollRestoration waits for async content height growth before restoring POP offset', () => {
	let docHeight = 900;
	let currentScrollY = 0;
	let resizeCallback = null;
	let observerDisconnected = false;
	let outcome = null;

	const cancel = startAsyncScrollRestoration({
		targetY: 1100,
		getMetrics: () => ({
			scrollHeight: docHeight,
			viewportHeight: 800,
			scrollY: currentScrollY,
		}),
		scrollToY: (y) => {
			currentScrollY = y;
		},
		observeResize: (cb) => {
			resizeCallback = cb;
			return () => {
				observerDisconnected = true;
			};
		},
		registerCancelListeners: () => () => {},
		setTimer: () => 1,
		clearTimer: () => {},
		onDone: (result) => {
			outcome = result;
		},
	});

	assert.equal(currentScrollY, 0);
	assert.equal(observerDisconnected, false);

	// Skeleton expands slightly, still too short
	docHeight = 1400;
	resizeCallback();
	assert.equal(currentScrollY, 0);

	// Cached/async list finishes rendering
	docHeight = 2400;
	resizeCallback();
	assert.equal(currentScrollY, 1100);
	assert.equal(observerDisconnected, true);
	assert.deepEqual(outcome, { status: 'restored', targetY: 1100, appliedY: 1100 });

	cancel();
});

test('startAsyncScrollRestoration cancels immediately when user manually scrolls', () => {
	let docHeight = 900;
	let currentScrollY = 120;
	let cancelHandler = null;
	let resizeCallback = null;
	let observerDisconnected = false;
	let timerCleared = false;
	let outcome = null;

	startAsyncScrollRestoration({
		targetY: 1400,
		getMetrics: () => ({
			scrollHeight: docHeight,
			viewportHeight: 800,
			scrollY: currentScrollY,
		}),
		scrollToY: (y) => {
			currentScrollY = y;
		},
		observeResize: (cb) => {
			resizeCallback = cb;
			return () => {
				observerDisconnected = true;
			};
		},
		registerCancelListeners: (cb) => {
			cancelHandler = cb;
			return () => {};
		},
		setTimer: () => 42,
		clearTimer: () => {
			timerCleared = true;
		},
		onDone: (result) => {
			outcome = result;
		},
	});

	cancelHandler();
	assert.equal(observerDisconnected, true);
	assert.equal(timerCleared, true);
	assert.deepEqual(outcome, { status: 'noop', targetY: 1400, appliedY: 120 });

	// Later resize must not override user scroll position
	docHeight = 3000;
	resizeCallback();
	assert.equal(currentScrollY, 120);
});

test('isScrollCancelKey identifies keyboard scroll triggers', () => {
	assert.equal(isScrollCancelKey('ArrowDown'), true);
	assert.equal(isScrollCancelKey('PageDown'), true);
	assert.equal(isScrollCancelKey(' '), true);
	assert.equal(isScrollCancelKey('Tab'), false);
	assert.equal(isScrollCancelKey('Enter'), false);
});

test('WatchPage and TweetWatchPage do not override POP scroll restoration with unconditional scrollTo(0)', () => {
	const watchPageSource = readFileSync(
		new URL('../src/pages/WatchPage.tsx', import.meta.url),
		'utf8',
	);
	const tweetWatchSource = readFileSync(
		new URL('../src/pages/TweetWatchPage.tsx', import.meta.url),
		'utf8',
	);

	assert.equal(/window\.scrollTo\s*\(/.test(watchPageSource), false);
	assert.equal(/window\.scrollTo\s*\(/.test(tweetWatchSource), false);
	assert.match(tweetWatchSource, /location\.hash === '#comments'/);
});
