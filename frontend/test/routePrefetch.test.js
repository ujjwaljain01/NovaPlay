import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
	composePrefetchHandlers,
	createPrefetchIntentController,
	createRoutePrefetcher,
	isPrefetchAllowed,
	matchPrefetchTarget,
	normalizeTargetPathname,
} from '../src/routes/route-prefetch-core.ts';

test('normalizeTargetPathname and matchPrefetchTarget resolve watch, channel, handle, and tweet routes', () => {
	assert.equal(normalizeTargetPathname('/watch/abc123?t=45#player'), '/watch/abc123');
	assert.equal(normalizeTargetPathname({ pathname: '/channel/alice/' }), '/channel/alice');

	assert.deepEqual(matchPrefetchTarget('/watch/vid_1'), {
		kind: 'watch',
		videoId: 'vid_1',
		dedupeKey: 'watch:vid_1',
	});
	assert.deepEqual(matchPrefetchTarget('/channel/CreatorOne'), {
		kind: 'channel',
		username: 'CreatorOne',
		viaHandle: false,
		dedupeKey: 'channel:creatorone',
	});
	assert.deepEqual(matchPrefetchTarget('/@CreatorOne'), {
		kind: 'channel',
		username: 'CreatorOne',
		viaHandle: true,
		dedupeKey: 'channel:creatorone',
	});
	assert.deepEqual(matchPrefetchTarget('/tweets/tw_9'), {
		kind: 'tweet',
		tweetId: 'tw_9',
		dedupeKey: 'tweet:tw_9',
	});

	assert.equal(matchPrefetchTarget('/videos'), null);
	assert.equal(matchPrefetchTarget('/@'), null);
	assert.equal(matchPrefetchTarget('/channel/'), null);
});

test('createRoutePrefetcher preloads chunk and query data, deduplicates concurrent calls, and respects staleTime', async () => {
	const prefetchedCalls = [];
	const chunkLoads = [];
	let currentNow = 10_000;
	const queryStates = new Map();

	let resolvePending;
	const pendingPromise = new Promise((resolve) => {
		resolvePending = resolve;
	});

	const prefetcher = createRoutePrefetcher({
		now: () => currentNow,
		getNavigator: () => ({ connection: { saveData: false } }),
		queryClient: {
			getQueryState: (key) => queryStates.get(JSON.stringify(key)),
			prefetchQuery: async ({ queryKey, queryFn, staleTime }) => {
				prefetchedCalls.push({ queryKey, staleTime });
				await queryFn();
			},
		},
		loaders: {
			watch: async () => {
				chunkLoads.push('watch');
			},
			channel: async () => {
				chunkLoads.push('channel');
			},
			handleChannel: async () => {
				chunkLoads.push('handleChannel');
			},
			tweetWatch: async () => {
				chunkLoads.push('tweetWatch');
			},
		},
		queries: {
			videoDetailKey: (id) => ['videos', 'detail', id],
			getVideo: (id) => pendingPromise.then(() => ({ _id: id })),
			channelProfileKey: (u) => ['channel', 'profile', u],
			getChannelProfile: async (u) => ({ username: u }),
			channelVideosKey: (u) => ['channel', u, 'videos', {}],
			getChannelVideos: async () => ({ docs: [] }),
			tweetDetailKey: (id) => ['tweets', 'detail', id],
			getTweetById: async (id) => ({ _id: id }),
		},
	});

	// Concurrent calls to same Watch destination deduplicate
	const p1 = prefetcher.prefetchRouteTarget('/watch/v1');
	const p2 = prefetcher.prefetchRouteTarget('/watch/v1');
	assert.equal(prefetcher.inFlightSize(), 1);
	resolvePending();
	await Promise.all([p1, p2]);
	assert.equal(prefetcher.inFlightSize(), 0);
	assert.equal(chunkLoads.filter((c) => c === 'watch').length, 1);
	assert.equal(prefetchedCalls.length, 1);

	// Fresh cache entry within staleTime skips refetching
	queryStates.set(JSON.stringify(['videos', 'detail', 'v1']), {
		dataUpdatedAt: 9_000,
		fetchStatus: 'idle',
		isInvalidated: false,
	});
	await prefetcher.prefetchRouteTarget('/watch/v1');
	assert.equal(prefetchedCalls.length, 1);

	// Channel prefetch fetches both profile and channel videos
	await prefetcher.prefetchRouteTarget('/channel/alice');
	assert.equal(chunkLoads.includes('channel'), true);
	assert.equal(prefetchedCalls.length, 3);
});

test('isPrefetchAllowed and createRoutePrefetcher suppress speculative fetches when saveData is true', async () => {
	assert.equal(isPrefetchAllowed({ connection: { saveData: true } }), false);
	assert.equal(isPrefetchAllowed({ connection: { saveData: false } }), true);
	assert.equal(isPrefetchAllowed(undefined), true);

	let called = 0;
	const prefetcher = createRoutePrefetcher({
		getNavigator: () => ({ connection: { saveData: true } }),
		queryClient: {
			prefetchQuery: async () => {
				called += 1;
			},
		},
		loaders: {
			watch: async () => {
				called += 1;
			},
			channel: async () => {
				called += 1;
			},
			handleChannel: async () => {
				called += 1;
			},
			tweetWatch: async () => {
				called += 1;
			},
		},
		queries: {
			videoDetailKey: (id) => ['videos', 'detail', id],
			getVideo: async () => ({}),
			channelProfileKey: (u) => ['channel', 'profile', u],
			getChannelProfile: async () => ({}),
			channelVideosKey: (u) => ['channel', u, 'videos', {}],
			getChannelVideos: async () => ({}),
			tweetDetailKey: (id) => ['tweets', 'detail', id],
			getTweetById: async () => ({}),
		},
	});

	await prefetcher.prefetchRouteTarget('/watch/v99');
	await prefetcher.prefetchRouteTarget('/channel/bob');
	assert.equal(called, 0);
});

test('createPrefetchIntentController debounces triggers and cancels on leave or blur', () => {
	const scheduled = [];
	const cleared = [];
	let nextId = 1;
	let triggered = 0;

	const controller = createPrefetchIntentController(
		() => {
			triggered += 1;
		},
		{
			delayMs: 80,
			setTimer: (fn, ms) => {
				const id = nextId++;
				scheduled.push({ id, fn, ms });
				return id;
			},
			clearTimer: (id) => {
				cleared.push(id);
			},
		},
	);

	controller.schedule();
	assert.equal(controller.isPending(), true);
	assert.equal(scheduled[0].ms, 80);

	// Cancel before timer fires (simulating mouseleave / blur)
	controller.cancel();
	assert.equal(controller.isPending(), false);
	assert.deepEqual(cleared, [1]);
	assert.equal(triggered, 0);

	// Reschedule and allow timer to fire
	controller.schedule();
	scheduled[1].fn();
	assert.equal(triggered, 1);
	assert.equal(controller.isPending(), false);
});

test('composePrefetchHandlers invokes both prefetch and caller handlers in order', () => {
	const calls = [];
	const merged = composePrefetchHandlers(
		{
			onMouseEnter: () => calls.push('prefetch:enter'),
			onMouseLeave: () => calls.push('prefetch:leave'),
			onFocus: () => calls.push('prefetch:focus'),
			onBlur: () => calls.push('prefetch:blur'),
		},
		{
			onMouseEnter: (e) => calls.push(`caller:enter:${e}`),
			onMouseLeave: (e) => calls.push(`caller:leave:${e}`),
			onFocus: (e) => calls.push(`caller:focus:${e}`),
			onBlur: (e) => calls.push(`caller:blur:${e}`),
		},
	);

	merged.onMouseEnter('m1');
	merged.onMouseLeave('m2');
	merged.onFocus('f1');
	merged.onBlur('f2');

	assert.deepEqual(calls, [
		'prefetch:enter',
		'caller:enter:m1',
		'prefetch:leave',
		'caller:leave:m2',
		'prefetch:focus',
		'caller:focus:f1',
		'prefetch:blur',
		'caller:blur:f2',
	]);
});

test('navigation components wire PrefetchLink and TweetCard wires useRoutePrefetch', () => {
	const prefetchLinkComponents = [
		'../src/features/videos/components/VideoThumbnail.tsx',
		'../src/features/videos/components/VideoMetadata.tsx',
		'../src/features/videos/components/VideoCard.tsx',
		'../src/features/search/components/SearchResultCard.tsx',
		'../src/features/playlist/components/PlaylistVideoRow.tsx',
		'../src/components/navigation/sidebar/SidebarSubscribedChannels.tsx',
		'../src/features/comments/components/CommentItem.tsx',
		'../src/features/tweets/components/TweetHeader.tsx',
		'../src/features/videos/components/watch/CreatorDescriptionSection.tsx',
		'../src/features/studio/components/StudioVideosTable.tsx',
	];

	for (const relPath of prefetchLinkComponents) {
		const source = readFileSync(new URL(relPath, import.meta.url), 'utf8');
		assert.match(source, /<PrefetchLink/, `Expected ${relPath} to render PrefetchLink`);
	}

	const tweetCardSource = readFileSync(
		new URL('../src/features/tweets/components/TweetCard.tsx', import.meta.url),
		'utf8',
	);
	assert.match(tweetCardSource, /useRoutePrefetch/);
	assert.match(tweetCardSource, /\{\.\.\.prefetchHandlers\}/);
});
