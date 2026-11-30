import test from 'node:test';
import assert from 'node:assert/strict';
import {
	SearchResponseSchema,
	SearchTweetResultSchema,
} from '../src/features/search/types/search.schemas.ts';
import { transformSearchTweetToTweet } from '../src/features/search/transformers/search-tweet.transformer.ts';
import { buildInterleavedSearchLayout } from '../src/features/search/utils/search-interleave.ts';

const baseOwner = {
	_id: 'u1',
	username: 'novacreator',
	fullName: 'Nova Creator',
	avatar: 'https://cdn.example.com/avatar.png',
};

test('SearchTweetResultSchema parses engagement fields and provides safe defaults', () => {
	const enriched = SearchTweetResultSchema.parse({
		contentType: 'tweet',
		_id: 't1',
		content: 'Hello #react',
		hashtags: ['react'],
		likesCount: 7,
		commentsCount: 3,
		isLiked: true,
		createdAt: '2026-01-01T00:00:00Z',
		owner: baseOwner,
	});
	assert.equal(enriched.likesCount, 7);
	assert.equal(enriched.commentsCount, 3);
	assert.equal(enriched.isLiked, true);

	const legacy = SearchTweetResultSchema.parse({
		contentType: 'tweet',
		_id: 't2',
		content: 'Legacy tweet',
		createdAt: '2026-01-01T00:00:00Z',
		owner: baseOwner,
	});
	assert.equal(legacy.likesCount, 0);
	assert.equal(legacy.commentsCount, 0);
	assert.equal(legacy.isLiked, false);
	assert.deepEqual(legacy.hashtags, []);
});

test('transformSearchTweetToTweet maps search tweet payload to Tweet view model', () => {
	const parsed = SearchTweetResultSchema.parse({
		contentType: 'tweet',
		_id: 't1',
		content: 'Building search #novaplay',
		hashtags: ['novaplay'],
		likesCount: 12,
		commentsCount: 4,
		isLiked: false,
		createdAt: '2026-01-02T12:00:00Z',
		owner: baseOwner,
	});
	const tweet = transformSearchTweetToTweet(parsed);
	assert.equal(tweet._id, 't1');
	assert.equal(tweet.likesCount, 12);
	assert.equal(tweet.commentsCount, 4);
	assert.equal(tweet.isLiked, false);
	assert.equal(tweet.owner.username, 'novacreator');
});

test('buildInterleavedSearchLayout handles 4+ videos, <4 videos, 0 tweets, 0 videos, and empty results', () => {
	const sixVideos = ['v1', 'v2', 'v3', 'v4', 'v5', 'v6'];
	const fourTweets = ['t1', 't2', 't3', 't4'];

	const full = buildInterleavedSearchLayout(sixVideos, fourTweets);
	assert.deepEqual(full.topVideos, ['v1', 'v2', 'v3', 'v4']);
	assert.deepEqual(full.tweets, ['t1', 't2', 't3']);
	assert.deepEqual(full.remainingVideos, ['v5', 'v6']);

	const fewVideos = buildInterleavedSearchLayout(['v1', 'v2'], ['t1', 't2']);
	assert.deepEqual(fewVideos.topVideos, ['v1', 'v2']);
	assert.deepEqual(fewVideos.tweets, ['t1', 't2']);
	assert.deepEqual(fewVideos.remainingVideos, []);

	const noTweets = buildInterleavedSearchLayout(sixVideos, []);
	assert.deepEqual(noTweets.topVideos, ['v1', 'v2', 'v3', 'v4']);
	assert.deepEqual(noTweets.tweets, []);
	assert.deepEqual(noTweets.remainingVideos, ['v5', 'v6']);

	const noVideos = buildInterleavedSearchLayout([], ['t1', 't2', 't3']);
	assert.deepEqual(noVideos.topVideos, []);
	assert.deepEqual(noVideos.tweets, ['t1', 't2', 't3']);
	assert.deepEqual(noVideos.remainingVideos, []);

	const empty = buildInterleavedSearchLayout([], []);
	assert.deepEqual(empty.topVideos, []);
	assert.deepEqual(empty.tweets, []);
	assert.deepEqual(empty.remainingVideos, []);
});

test('SearchResponseSchema validates video + enriched tweet search responses', () => {
	const parsed = SearchResponseSchema.parse({
		results: [
			{
				contentType: 'video',
				_id: 'v1',
				title: 'React Search Tutorial',
				description: 'Full guide',
				videoFile: 'https://cdn.example.com/v1.mp4',
				thumbnail: 'https://cdn.example.com/v1.jpg',
				duration: 185,
				views: 4200,
				createdAt: '2026-01-01T00:00:00Z',
				owner: baseOwner,
			},
			{
				contentType: 'tweet',
				_id: 't1',
				content: 'React tweet',
				likesCount: 2,
				commentsCount: 1,
				isLiked: false,
				createdAt: '2026-01-01T00:00:00Z',
				owner: baseOwner,
			},
		],
		page: 1,
		hasNextPage: false,
		totalResults: 2,
	});
	assert.equal(parsed.results.length, 2);
});
