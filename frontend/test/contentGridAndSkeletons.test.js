import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { CONTENT_GRID_CLASSES } from '../src/constants/content-grid.ts';

function collectSourceFiles(dir) {
	const results = [];
	for (const entry of readdirSync(dir)) {
		const fullPath = join(dir, entry);
		const stat = statSync(fullPath);
		if (stat.isDirectory()) {
			results.push(...collectSourceFiles(fullPath));
		} else if (fullPath.endsWith('.ts') || fullPath.endsWith('.tsx')) {
			results.push(fullPath);
		}
	}
	return results;
}

test('CONTENT_GRID_CLASSES caps desktop card grids at 3 columns', () => {
	assert.match(CONTENT_GRID_CLASSES.VIDEO, /\blg:grid-cols-3\b/);
	assert.match(CONTENT_GRID_CLASSES.TWEET, /\blg:grid-cols-3\b/);
	assert.match(CONTENT_GRID_CLASSES.PLAYLIST, /\blg:grid-cols-3\b/);
	assert.equal(/grid-cols-4/.test(Object.values(CONTENT_GRID_CLASSES).join(' ')), false);
});

test('no 4-column card grid classes remain anywhere in frontend/src', () => {
	const srcRoot = new URL('../src', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
	const files = collectSourceFiles(srcRoot);
	const offenders = [];

	for (const file of files) {
		const content = readFileSync(file, 'utf8');
		if (/grid-cols-4/.test(content)) {
			offenders.push(file);
		}
	}

	assert.deepEqual(offenders, []);
});

test('feed, library, playlist, and channel views wire content-shaped skeletons and refetch recovery', () => {
	const checks = [
		{
			file: '../src/pages/VideosPage.tsx',
			patterns: [/QueryErrorState/, /isRetrying=\{isFetching\}/, /refetch\(\)/, /skeletonCount=\{6\}/],
		},
		{
			file: '../src/pages/TweetsPage.tsx',
			patterns: [/QueryErrorState/, /isRetrying=\{isFetching\}/, /refetch\(\)/, /skeletonCount=\{6\}/],
		},
		{
			file: '../src/pages/ExplorePage.tsx',
			patterns: [/CONTENT_GRID_CLASSES\.VIDEO/, /length:\s*6/, /QueryErrorState/, /isRetrying=\{isFetching\}/],
		},
		{
			file: '../src/pages/HistoryPage.tsx',
			patterns: [/VideoGridSkeleton/, /CONTENT_GRID_CLASSES\.VIDEO/, /QueryErrorState/, /isRetrying=\{isFetching\}/],
		},
		{
			file: '../src/pages/LikedPage.tsx',
			patterns: [/VideoGridSkeleton/, /CONTENT_GRID_CLASSES\.VIDEO/, /QueryErrorState/, /isRetrying=\{isFetching\}/],
		},
		{
			file: '../src/pages/SubscriptionsPage.tsx',
			patterns: [/SubscriptionsSkeleton/, /CONTENT_GRID_CLASSES\.VIDEO/, /QueryErrorState/, /isRetrying=\{isFetching\}/],
		},
		{
			file: '../src/pages/PlaylistsPage.tsx',
			patterns: [/PlaylistGridSkeleton/, /CONTENT_GRID_CLASSES\.PLAYLIST/, /QueryErrorState/, /isRetrying=\{isFetching\}/],
		},
		{
			file: '../src/pages/PlaylistDetailPage.tsx',
			patterns: [/PlaylistDetailSkeleton/, /QueryErrorState/, /isRetrying=\{isFetching\}/],
		},
		{
			file: '../src/pages/WatchLaterPage.tsx',
			patterns: [/PlaylistDetailSkeleton/, /QueryErrorState/, /isRetrying=\{isFetching\}/],
		},
		{
			file: '../src/pages/ChannelPage.tsx',
			patterns: [
				/ChannelPageSkeleton/,
				/VideoGridSkeleton/,
				/TweetGridSkeleton/,
				/PlaylistGridSkeleton/,
				/CONTENT_GRID_CLASSES\.VIDEO/,
				/CONTENT_GRID_CLASSES\.PLAYLIST/,
				/QueryErrorState/,
			],
		},
		{
			file: '../src/pages/TweetWatchPage.tsx',
			patterns: [/TweetWatchSkeleton/, /QueryErrorState/, /isRetrying=\{isFetching\}/],
		},
		{
			file: '../src/features/videos/components/watch/RecommendationsSidebar.tsx',
			patterns: [/RecommendationsSidebarSkeleton/],
		},
		{
			file: '../src/features/comments/components/CommentSection.tsx',
			patterns: [/CommentListSkeleton/, /disabled=\{isFetching\}/, /aria-busy=\{isFetching\}/],
		},
		{
			file: '../src/features/tweets/components/TweetSectionSkeleton.tsx',
			patterns: [/count = 3/, /CONTENT_GRID_CLASSES\.TWEET/],
		},
		{
			file: '../src/features/videos/components/VideoGrid.tsx',
			patterns: [/VideoGridSkeleton/, /skeletonCount = 6/, /CONTENT_GRID_CLASSES\.VIDEO/],
		},
	];

	for (const { file, patterns } of checks) {
		const source = readFileSync(new URL(file, import.meta.url), 'utf8');
		for (const pattern of patterns) {
			assert.match(source, pattern, `Expected ${file} to match ${pattern}`);
		}
	}
});
