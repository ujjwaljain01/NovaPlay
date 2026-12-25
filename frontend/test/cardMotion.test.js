import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
	applyRubberBandDamping,
	isAtBottomEdge,
	isAtTopEdge,
	nextRubberBandRawOffset,
	RUBBER_BAND_MAX_PX,
} from '../src/components/motion/rubber-band.utils.ts';
import { getMaskClipPath } from '../src/components/motion/mask-reveal.utils.ts';

test('applyRubberBandDamping is symmetric, monotonic, and asymptotically bounded', () => {
	assert.equal(applyRubberBandDamping(0), 0);
	assert.equal(applyRubberBandDamping(Number.NaN), 0);

	const small = applyRubberBandDamping(40);
	const medium = applyRubberBandDamping(160);
	const large = applyRubberBandDamping(10000);

	assert.ok(small > 0);
	assert.ok(medium > small);
	assert.ok(large > medium);
	assert.ok(large < RUBBER_BAND_MAX_PX);

	assert.equal(applyRubberBandDamping(-120), -applyRubberBandDamping(120));
});

test('scroll edge helpers and nextRubberBandRawOffset respect top, bottom, and mid-page boundaries', () => {
	const atTop = { scrollY: 0, viewportHeight: 800, scrollHeight: 2400 };
	const inMiddle = { scrollY: 600, viewportHeight: 800, scrollHeight: 2400 };
	const atBottom = { scrollY: 1600, viewportHeight: 800, scrollHeight: 2400 };

	assert.equal(isAtTopEdge(atTop), true);
	assert.equal(isAtBottomEdge(atTop), false);
	assert.equal(isAtTopEdge(inMiddle), false);
	assert.equal(isAtBottomEdge(inMiddle), false);
	assert.equal(isAtTopEdge(atBottom), false);
	assert.equal(isAtBottomEdge(atBottom), true);

	// Mid-page never overscrolls
	assert.equal(
		nextRubberBandRawOffset({ currentRaw: 0, pullDelta: 80, metrics: inMiddle }),
		0,
	);
	assert.equal(
		nextRubberBandRawOffset({ currentRaw: 0, pullDelta: -80, metrics: inMiddle }),
		0,
	);

	// Top edge accumulates positive pull (content pulled down)
	assert.equal(
		nextRubberBandRawOffset({ currentRaw: 0, pullDelta: 60, metrics: atTop }),
		60,
	);

	// Opposite scroll unwinds active pull back toward 0 without jumping past zero
	assert.equal(
		nextRubberBandRawOffset({ currentRaw: 40, pullDelta: -100, metrics: atTop }),
		0,
	);

	// Bottom edge accumulates negative pull (content pulled up)
	assert.equal(
		nextRubberBandRawOffset({ currentRaw: 0, pullDelta: -60, metrics: atBottom }),
		-60,
	);
});

test('all card-grid pages mount RubberBandGridContainer', () => {
	const gridPages = [
		'../src/pages/HomePage.tsx',
		'../src/pages/VideosPage.tsx',
		'../src/pages/TweetsPage.tsx',
		'../src/pages/ExplorePage.tsx',
		'../src/pages/SubscriptionsPage.tsx',
		'../src/pages/HistoryPage.tsx',
		'../src/pages/LikedPage.tsx',
		'../src/pages/PlaylistsPage.tsx',
		'../src/pages/ChannelPage.tsx',
		'../src/pages/SearchPage.tsx',
	];

	for (const relPath of gridPages) {
		const source = readFileSync(new URL(relPath, import.meta.url), 'utf8');
		assert.match(
			source,
			/<RubberBandGridContainer/,
			`Expected ${relPath} to wrap its card grid with RubberBandGridContainer`,
		);
	}
});

test('shared-element expand transition and MotionConfig reducedMotion are wired across cards and destinations', () => {
	const appProviders = readFileSync(
		new URL('../src/providers/AppProviders.tsx', import.meta.url),
		'utf8',
	);
	const appLayout = readFileSync(
		new URL('../src/layouts/AppLayout.tsx', import.meta.url),
		'utf8',
	);
	const videoCard = readFileSync(
		new URL('../src/features/videos/components/VideoCard.tsx', import.meta.url),
		'utf8',
	);
	const tweetCard = readFileSync(
		new URL('../src/features/tweets/components/TweetCard.tsx', import.meta.url),
		'utf8',
	);
	const watchPage = readFileSync(
		new URL('../src/pages/WatchPage.tsx', import.meta.url),
		'utf8',
	);
	const tweetWatchPage = readFileSync(
		new URL('../src/pages/TweetWatchPage.tsx', import.meta.url),
		'utf8',
	);

	assert.match(appProviders, /MotionConfig\s+reducedMotion="user"/);
	assert.match(appLayout, /<CardExpandOverlay\s*\/>/);
	assert.match(videoCard, /useCardExpandStore/);
	assert.match(videoCard, /startExpand/);
	assert.match(tweetCard, /useCardExpandStore/);
	assert.match(tweetCard, /startExpand/);
	assert.match(watchPage, /useCardExpandTarget\('video'/);
	assert.match(tweetWatchPage, /useCardExpandTarget\('tweet'/);
});

test('getMaskClipPath produces expected inset clips and MaskRevealImage is scoped to CoverBannerImage (not thumbnails)', () => {
	assert.equal(getMaskClipPath('up', false), 'inset(100% 0% 0% 0%)');
	assert.equal(getMaskClipPath('down', false), 'inset(0% 0% 100% 0%)');
	assert.equal(getMaskClipPath('left', false), 'inset(0% 0% 0% 100%)');
	assert.equal(getMaskClipPath('right', false), 'inset(0% 100% 0% 0%)');
	assert.equal(getMaskClipPath('center', false), 'inset(50% 0% 50% 0%)');
	assert.equal(getMaskClipPath('up', true), 'inset(0% 0% 0% 0%)');
	assert.equal(getMaskClipPath('center', true), 'inset(0% 0% 0% 0%)');

	const coverSource = readFileSync(
		new URL('../src/components/media/CoverBannerImage.tsx', import.meta.url),
		'utf8',
	);
	assert.match(coverSource, /<MaskRevealImage\b/);

	const thumbnailTargets = [
		'../src/features/videos/components/VideoThumbnail.tsx',
		'../src/features/playlist/components/PlaylistCard.tsx',
		'../src/features/playlist/components/PlaylistVideoRow.tsx',
		'../src/features/search/components/SearchResultCard.tsx',
		'../src/features/studio/components/StudioVideosTable.tsx',
	];

	for (const relPath of thumbnailTargets) {
		const source = readFileSync(new URL(relPath, import.meta.url), 'utf8');
		assert.doesNotMatch(
			source,
			/<MaskRevealImage\b/,
			`Expected ${relPath} not to render MaskRevealImage`,
		);
	}

	const maskRevealSource = readFileSync(
		new URL('../src/components/motion/MaskRevealImage.tsx', import.meta.url),
		'utf8',
	);
	assert.doesNotMatch(
		maskRevealSource,
		/skeleton-shimmer/,
		'MaskRevealImage must not render a competing skeleton-shimmer during mask reveal',
	);
	assert.match(maskRevealSource, /data-skeleton-handoff="loader"/);
});
