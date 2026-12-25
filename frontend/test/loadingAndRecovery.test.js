import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildHomeFeed } from '../src/features/home/home.transformer.ts';

function makeVideo(id) {
	return {
		_id: id,
		title: `Video ${id}`,
		thumbnail: `https://cdn.example.com/${id}.jpg`,
		duration: 120,
		views: 100,
		createdAt: '2026-12-01T00:00:00.000Z',
		owner: {
			_id: 'u1',
			fullName: 'Creator',
			username: 'creator',
			avatar: '',
		},
	};
}

function makeTweet(id) {
	return {
		_id: id,
		content: `Tweet ${id}`,
		createdAt: '2026-12-01T00:00:00.000Z',
		owner: {
			_id: 'u1',
			fullName: 'Creator',
			username: 'creator',
			avatar: '',
		},
		likesCount: 1,
		commentsCount: 0,
		isLiked: false,
	};
}

test('buildHomeFeed slices 3 videos and 3 tweets per section and forwards refetch/isRefetching', async () => {
	const videos = Array.from({ length: 10 }, (_, i) => makeVideo(`v${i + 1}`));
	const tweets = Array.from({ length: 8 }, (_, i) => makeTweet(`t${i + 1}`));

	let refetchCalls = 0;
	const feed = buildHomeFeed({
		videos,
		tweets,
		isLoading: false,
		isError: true,
		isRefetching: true,
		refetch: async () => {
			refetchCalls += 1;
		},
	});

	assert.equal(feed.recommendedVideos.length, 3);
	assert.equal(feed.trendingVideos.length, 3);
	assert.equal(feed.latestVideos.length, 3);
	assert.equal(feed.latestTweets.length, 3);
	assert.equal(feed.communityTweets.length, 3);
	assert.deepEqual(
		feed.latestTweets.map((t) => t._id),
		['t1', 't2', 't3'],
	);
	assert.deepEqual(
		feed.communityTweets.map((t) => t._id),
		['t4', 't5', 't6'],
	);
	assert.equal(feed.isRefetching, true);

	await feed.refetch();
	assert.equal(refetchCalls, 1);
});

test('HomeFeed invokes local refetch() via QueryErrorState and never calls window.location.reload()', () => {
	const homeFeedSource = readFileSync(
		new URL('../src/components/home/feed/HomeFeed.tsx', import.meta.url),
		'utf8',
	);
	const useHomeFeedSource = readFileSync(
		new URL('../src/features/home/useHomeFeed.ts', import.meta.url),
		'utf8',
	);
	const queryErrorStateSource = readFileSync(
		new URL('../src/components/common/QueryErrorState.tsx', import.meta.url),
		'utf8',
	);

	assert.equal(homeFeedSource.includes('window.location.reload'), false);
	assert.match(homeFeedSource, /<QueryErrorState/);
	assert.match(homeFeedSource, /isRetrying=\{isRefetching\}/);
	assert.match(homeFeedSource, /onRetry=\{\(\) => void refetch\(\)\}/);
	assert.match(homeFeedSource, /<VideoSectionSkeleton count=\{3\} \/>/);
	assert.match(homeFeedSource, /<TweetSectionSkeleton count=\{3\} \/>/);

	assert.match(useHomeFeedSource, /refetch:\s*refetchVideos/);
	assert.match(useHomeFeedSource, /refetch:\s*refetchTweets/);
	assert.match(useHomeFeedSource, /isRefetching/);

	assert.match(queryErrorStateSource, /role="alert"/);
	assert.match(queryErrorStateSource, /disabled=\{isRetrying\}/);
	assert.match(queryErrorStateSource, /aria-busy=\{isRetrying\}/);
});

test('LoadingTransition swaps skeleton loaders without vertical y-offset or mode="wait" gap and WatchPage preserves WatchPageSkeleton', () => {
	const loadingTransitionSource = readFileSync(
		new URL('../src/components/common/LoadingTransition.tsx', import.meta.url),
		'utf8',
	);
	const watchPageSource = readFileSync(
		new URL('../src/pages/WatchPage.tsx', import.meta.url),
		'utf8',
	);

	assert.equal(/y:\s*6/.test(loadingTransitionSource), false);
	assert.match(loadingTransitionSource, /if\s*\(loader\)/);
	assert.match(loadingTransitionSource, /<LogoLoader/);
	assert.match(watchPageSource, /loader=\{<WatchPageSkeleton(?:\s+[^>]*)?\/>\}/);
});
