import test from 'node:test';
import assert from 'node:assert/strict';
import { feedFilters, getServerFeedFilter, getTweetFeedFilter } from '../src/data/feed-filters.ts';

test('feed filters contain the exact fourteen labels in order', () => {
	assert.deepEqual(feedFilters.map(({ label }) => label), [
		'All', 'Recently Uploaded', 'New to you', 'Watched', 'Music', 'Gaming',
		'Tech', 'Podcasts', 'Coding', 'Live', 'News', 'Sports', 'Comedy', 'Design',
	]);
	assert.equal(feedFilters.length, 14);
});

test('only server filters map to backend query values', () => {
	assert.equal(getServerFeedFilter('all'), 'all');
	assert.equal(getServerFeedFilter('watched'), 'watched');
	assert.equal(getServerFeedFilter('topic-music'), null);
});

test('tweet feed filter excludes watched and new_to_you modes while keeping all and recently_uploaded', () => {
	assert.equal(getTweetFeedFilter('all'), 'all');
	assert.equal(getTweetFeedFilter('recently_uploaded'), 'recently_uploaded');
	assert.equal(getTweetFeedFilter('new_to_you'), null);
	assert.equal(getTweetFeedFilter('watched'), null);
});
