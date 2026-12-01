import test from 'node:test';
import assert from 'node:assert/strict';
import {
	getNextNavbarSearchActiveIndex,
	getSyncedSearchInputValue,
	isTargetInsideNavbarSearch,
} from '../src/components/navigation/navbar/navbar-search.utils.ts';
import {
	buildNavbarSearchGroups,
	buildNavbarSearchRoute,
	buildNavbarSearchRequestParams,
	getNavbarSearchScopes,
} from '../src/features/search/utils/navbar-search.utils.ts';

const owner = {
	_id: 'user-1',
	username: 'nova',
	fullName: 'Nova Creator',
	avatar: 'https://cdn.example.com/avatar.png',
};

const emptyResponse = { results: [], page: 1, hasNextPage: false, totalResults: 0 };

test('navbar search scopes all preview content types without dropdown filters', () => {
	assert.deepEqual(getNavbarSearchScopes(), ['all', 'channel', 'playlist']);
	assert.deepEqual(
		buildNavbarSearchRequestParams('  react  '),
		[
			{ q: 'react', type: 'all', date: 'anytime', page: 1, limit: 4 },
			{ q: 'react', type: 'channel', date: 'anytime', page: 1, limit: 4 },
			{ q: 'react', type: 'playlist', date: 'anytime', page: 1, limit: 4 },
		],
	);
});

test('full-results route preserves the normalized query', () => {
	assert.equal(
		buildNavbarSearchRoute('  react hooks  '),
		'/search?q=react%20hooks',
	);
	assert.equal(buildNavbarSearchRoute('   '), null);
});

test('outside interaction helper distinguishes inside vs outside targets', () => {
	const insideNode = { id: 'dropdown-option' };
	const outsideNode = { id: 'page-body' };
	const desktopContainer = { contains: (node) => node === insideNode };

	assert.equal(isTargetInsideNavbarSearch(insideNode, [desktopContainer, null]), true);
	assert.equal(isTargetInsideNavbarSearch(outsideNode, [desktopContainer, null]), false);
	assert.equal(isTargetInsideNavbarSearch(null, [desktopContainer]), false);
});

test('navbar search input synchronizes from query and hashtag search URLs', () => {
	assert.equal(getSyncedSearchInputValue('/search', 'typescripts'), 'typescripts');
	assert.equal(getSyncedSearchInputValue('/search', null, '/search', 'Gaming'), '#Gaming');
	assert.equal(getSyncedSearchInputValue('/search', null), '');
	assert.equal(getSyncedSearchInputValue('/', 'typescripts'), null);
});

test('navbar search keyboard navigation wraps and starts at the nearest edge', () => {
	assert.equal(getNextNavbarSearchActiveIndex(-1, 'down', 3), 0);
	assert.equal(getNextNavbarSearchActiveIndex(-1, 'up', 3), 2);
	assert.equal(getNextNavbarSearchActiveIndex(2, 'down', 3), 0);
	assert.equal(getNextNavbarSearchActiveIndex(0, 'up', 3), 2);
	assert.equal(getNextNavbarSearchActiveIndex(0, 'down', 0), -1);
});

test('navbar search groups results and maps each content type to its destination', () => {
	const groups = buildNavbarSearchGroups(
		[
			{
				...emptyResponse,
				results: [
					{
						contentType: 'video',
						_id: 'video-1',
						title: 'React guide #ReactJS',
						description: 'Learn #NovaPlay',
						videoFile: 'video.mp4',
						thumbnail: 'thumbnail.jpg',
						duration: 30,
						createdAt: '2026-01-01T00:00:00.000Z',
						owner,
					},
					{
						contentType: 'tweet',
						_id: 'tweet-1',
						content: 'React is fun',
						hashtags: ['react'],
						createdAt: '2026-01-01T00:00:00.000Z',
						owner,
					},
				],
			},
			{
				...emptyResponse,
				results: [
					{
						contentType: 'channel',
						_id: 'channel-1',
						username: 'nova',
						fullName: 'Nova Creator',
						avatar: owner.avatar,
						createdAt: '2026-01-01T00:00:00.000Z',
					},
				],
			},
			{
				...emptyResponse,
				results: [
					{
						contentType: 'playlist',
						_id: 'playlist-1',
						name: 'React Basics',
						description: 'A playlist',
						owner,
					},
				],
			},
		],
		'react',
	);

	assert.deepEqual(groups.map((group) => group.key), [
		'video',
		'tweet',
		'channel',
		'playlist',
		'hashtag',
	]);
	assert.equal(groups[0].items[0].route, '/watch/video-1');
	assert.equal(groups[1].items[0].route, '/tweets/tweet-1');
	assert.equal(groups[2].items[0].route, '/channel/nova');
	assert.equal(groups[3].items[0].route, '/playlists/playlist-1');
	assert.deepEqual(groups[4].items.map((item) => item.label), ['#reactjs', '#react']);
});

test('typed hashtag remains a direct suggestion without matching result data', () => {
	const groups = buildNavbarSearchGroups([emptyResponse], '  ##Music  ');
	assert.deepEqual(groups[4].items, [
		{
			id: 'hashtag:#music',
			kind: 'hashtag',
			label: '#music',
			description: 'Explore videos and posts',
			route: '/search?tag=music',
		},
	]);
});
