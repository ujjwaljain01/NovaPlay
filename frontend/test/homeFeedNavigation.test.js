import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HOME_SECTION_ROUTES } from '../src/constants/home-sections.ts';
import { ROUTES } from '../src/routes/route-paths.ts';

function matchesRegisteredRoute(targetHref) {
	const pathname = targetHref.split(/[?#]/)[0];
	const explicitRoutes = Object.entries(ROUTES)
		.filter(([key]) => key !== 'HANDLE_CHANNEL' && key !== 'NOT_FOUND')
		.map(([, pattern]) => pattern);

	return explicitRoutes.some((pattern) => {
		const escaped = pattern
			.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
			.replace(/:[^/]+/g, '[^/]+');
		return new RegExp(`^${escaped}$`).test(pathname);
	});
}

test('HOME_SECTION_ROUTES maps every HomeFeed section to an explicit registered route', () => {
	assert.equal(HOME_SECTION_ROUTES.TRENDING, '/explore/trending');
	assert.equal(HOME_SECTION_ROUTES.RECOMMENDED, '/videos');
	assert.equal(HOME_SECTION_ROUTES.LATEST, '/videos');
	assert.equal(HOME_SECTION_ROUTES.LATEST_TWEETS, '/tweets');
	assert.equal(HOME_SECTION_ROUTES.COMMUNITY_UPDATES, '/tweets');

	for (const [section, href] of Object.entries(HOME_SECTION_ROUTES)) {
		assert.equal(
			matchesRegisteredRoute(href),
			true,
			`Expected ${section} route "${href}" to match an explicit route in ROUTES`,
		);
	}
});

test('HomeFeed wires HOME_SECTION_ROUTES for all sections and avoids unregistered /trending', () => {
	const homeFeedSource = readFileSync(
		new URL('../src/components/home/feed/HomeFeed.tsx', import.meta.url),
		'utf8',
	);

	assert.match(homeFeedSource, /HOME_SECTION_ROUTES\.RECOMMENDED/);
	assert.match(homeFeedSource, /HOME_SECTION_ROUTES\.LATEST_TWEETS/);
	assert.match(homeFeedSource, /HOME_SECTION_ROUTES\.TRENDING/);
	assert.match(homeFeedSource, /HOME_SECTION_ROUTES\.COMMUNITY_UPDATES/);
	assert.match(homeFeedSource, /HOME_SECTION_ROUTES\.LATEST/);

	assert.equal(/["']\/trending["']/.test(homeFeedSource), false);
});

test('VideoSection and TweetSection render section links via FeedSectionHeader and route-config registers target routes', () => {
	const feedSectionHeaderSource = readFileSync(
		new URL('../src/components/common/FeedSectionHeader.tsx', import.meta.url),
		'utf8',
	);
	const videoSectionSource = readFileSync(
		new URL('../src/features/videos/components/VideoSection.tsx', import.meta.url),
		'utf8',
	);
	const tweetSectionSource = readFileSync(
		new URL('../src/features/tweets/components/TweetSection.tsx', import.meta.url),
		'utf8',
	);
	const routeConfigSource = readFileSync(
		new URL('../src/routes/route-config.tsx', import.meta.url),
		'utf8',
	);

	assert.match(feedSectionHeaderSource, /<Link[\s\S]*?to=\{viewAllHref\}/);
	assert.match(videoSectionSource, /<FeedSectionHeader[\s\S]*?viewAllHref=\{viewAllHref\}/);
	assert.match(tweetSectionSource, /viewAllHref = ROUTES\.TWEETS/);
	assert.match(tweetSectionSource, /<FeedSectionHeader[\s\S]*?viewAllHref=\{viewAllHref\}/);

	for (const routeKey of [
		'ROUTES.VIDEOS',
		'ROUTES.TWEETS',
		'ROUTES.EXPLORE',
		'ROUTES.WATCH',
		'ROUTES.TWEET_WATCH',
		'ROUTES.CHANNEL',
		'ROUTES.SEARCH',
	]) {
		assert.equal(
			routeConfigSource.includes(routeKey),
			true,
			`Expected route-config.tsx to wire ${routeKey}`,
		);
	}
});
