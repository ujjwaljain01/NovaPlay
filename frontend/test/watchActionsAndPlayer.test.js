import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
	resolveWatchAutoPlayOnLoad,
	resolveWatchPlaybackState,
} from '../src/features/videos/utils/watch-playback.ts';

const videoInfoBarSource = readFileSync(
	new URL(
		'../src/features/videos/components/watch/VideoInfoBar.tsx',
		import.meta.url,
	),
	'utf8',
);

const videoMenuSource = readFileSync(
	new URL('../src/features/videos/components/VideoMenu.tsx', import.meta.url),
	'utf8',
);

const videoPlayerSource = readFileSync(
	new URL(
		'../src/features/videos/components/VideoPlayer.tsx',
		import.meta.url,
	),
	'utf8',
);

const videoCardSource = readFileSync(
	new URL('../src/features/videos/components/VideoCard.tsx', import.meta.url),
	'utf8',
);

test('VideoInfoBar removes unsupported local dislike state and wires accessible VideoMenu overflow + shareLink', () => {
	assert.equal(videoInfoBarSource.includes('ThumbsDownIcon'), false);
	assert.equal(videoInfoBarSource.includes('disliked'), false);
	assert.match(videoInfoBarSource, /shareLink/);
	assert.match(videoInfoBarSource, /<VideoMenu/);
	assert.match(videoInfoBarSource, /triggerAriaLabel="More video actions"/);
	assert.match(videoInfoBarSource, /hidden h-9 gap-1\.5 rounded-\[3px\] px-4 text-xs font-semibold sm:inline-flex/);
	assert.match(videoInfoBarSource, /sm:hidden/);
	assert.match(videoInfoBarSource, /h-11 w-11 min-h-11 min-w-11 text-foreground sm:hidden/);
	assert.match(videoInfoBarSource, /aria-label="Video link to copy manually"/);
	assert.match(videoInfoBarSource, /aria-live="polite"/);
});

test('VideoMenu shares resilient shareLink/copyToClipboard helpers and supports Watch overflow items', () => {
	assert.match(videoMenuSource, /from '@\/lib\/share'/);
	assert.match(videoMenuSource, /Save to playlist/);
	assert.match(videoMenuSource, /Save to Watch Later/);
	assert.match(videoMenuSource, /Copy Link/);
	assert.match(videoMenuSource, /Share/);
	assert.match(videoMenuSource, /triggerAriaLabel = 'Video options'/);
});

test('VideoPlayer disables Vidstack default gestures and attaches coordinated gesture handlers + HUD overlays', () => {
	assert.match(videoPlayerSource, /noGestures/);
	assert.match(videoPlayerSource, /usePlayerGestures/);
	assert.match(videoPlayerSource, /data-testid="player-speed-hud"/);
	assert.match(videoPlayerSource, /data-testid="player-seek-hud"/);
	assert.match(videoPlayerSource, /onPointerDown=\{gestureHandlers\.onPointerDown\}/);
	assert.match(videoPlayerSource, /onContextMenu=\{gestureHandlers\.onContextMenu\}/);
	assert.match(videoPlayerSource, /player-gesture-surface[\s\S]*select-none/);
	assert.match(videoPlayerSource, /player-seek-ripple/);
	assert.match(videoPlayerSource, /role="status"[\s\S]*aria-live="polite"/);
	assert.match(videoPlayerSource, /SeekBackward10CueIcon/);
	assert.match(videoPlayerSource, /SeekForward10CueIcon/);
	assert.match(videoPlayerSource, /data-testid="player-control-seek-backward"/);
	assert.match(videoPlayerSource, /data-testid="player-control-seek-forward"/);
	assert.match(videoPlayerSource, /data-testid="player-mobile-seek-backward"/);
	assert.match(videoPlayerSource, /data-testid="player-mobile-seek-forward"/);
});

test('VideoCard renders VideoMenu and uses 55/45 split in horizontal Up Next layout', () => {
	const menuMatches = videoCardSource.match(/<VideoMenu\b/g) ?? [];
	const thumbMatches = videoCardSource.match(/<VideoThumbnail\b/g) ?? [];
	assert.equal(menuMatches.length, 2);
	assert.equal(thumbMatches.length, 2);
	assert.match(videoCardSource, /layout === 'horizontal'/);
	assert.match(videoCardSource, /grid-cols-\[minmax\(0,55fr\)_minmax\(0,45fr\)\]/);
});

const watchPageSource = readFileSync(
	new URL('../src/pages/WatchPage.tsx', import.meta.url),
	'utf8',
);

const useVideoSource = readFileSync(
	new URL('../src/features/videos/hooks/useVideo.ts', import.meta.url),
	'utf8',
);

test('VideoPlayer attaches hls.js via onProviderChange, listens for fatal errors, and destroys hls instance cleanly', () => {
	assert.match(videoPlayerSource, /import Hls[\s\S]*from 'hls\.js'/);
	assert.match(videoPlayerSource, /isHLSProvider\(provider\)/);
	assert.match(videoPlayerSource, /provider\.library = Hls/);
	assert.match(videoPlayerSource, /onProviderChange=\{handleProviderChange\}/);
	assert.match(videoPlayerSource, /onHlsInstance=\{handleHlsInstance\}/);
	assert.match(videoPlayerSource, /Hls\.Events\.ERROR/);
	assert.match(videoPlayerSource, /data\?\.fatal/);
	assert.match(videoPlayerSource, /destroyActiveHls/);
	assert.match(videoPlayerSource, /onError=\{handleMediaError\}/);
});

test('useVideo polls every 5s while status is QUEUED or PROCESSING', () => {
	assert.match(useVideoSource, /refetchInterval/);
	assert.match(useVideoSource, /QUEUED/);
	assert.match(useVideoSource, /PROCESSING/);
});

test('resolveWatchPlaybackState handles READY HLS, PROCESSING/QUEUED progressive fallback, non-playable placeholder, and FAILED', () => {
	const cdn = 'https://cdn.novaplay.example';
	const vid = '65f000000000000000000123';

	const readyState = resolveWatchPlaybackState(
		{
			status: 'READY',
			thumbnailUrl: `${cdn}/videos/thumbnails/t1.jpg`,
			hlsUrl: `${cdn}/videos/${vid}/hls/master.m3u8`,
			fallbackVideoUrl: `${cdn}/videos/${vid}/raw/clip.mp4`,
			availableResolutions: [1080, 720],
			source: { s3Key: `videos/${vid}/raw/clip.mp4`, isWebPlayable: true },
		},
		cdn,
	);
	assert.equal(readyState.mode, 'hls');
	assert.equal(readyState.src, `${cdn}/videos/${vid}/hls/master.m3u8`);
	assert.equal(readyState.fallbackSrc, `${cdn}/videos/${vid}/raw/clip.mp4`);
	assert.equal(
		readyState.poster,
		`${cdn}/videos/thumbnails/t1.jpg`,
	);

	const fallbackState = resolveWatchPlaybackState(
		{
			status: 'PROCESSING',
			fallbackVideoUrl: `${cdn}/videos/${vid}/raw/clip.mp4`,
			source: { s3Key: `videos/${vid}/raw/clip.mp4`, isWebPlayable: true },
			processing: { progress: 42 },
		},
		cdn,
	);
	assert.equal(fallbackState.mode, 'progressive-fallback');
	assert.equal(
		fallbackState.src,
		`${cdn}/videos/${vid}/raw/clip.mp4`,
	);
	assert.equal(fallbackState.progress, 42);

	const placeholderState = resolveWatchPlaybackState(
		{
			status: 'PROCESSING',
			thumbnailUrl: `${cdn}/videos/thumbnails/t3.jpg`,
			source: { s3Key: `videos/${vid}/raw/clip.mp4`, isWebPlayable: false },
			processing: { progress: 15 },
		},
		cdn,
	);
	assert.equal(placeholderState.mode, 'processing-placeholder');
	assert.equal(placeholderState.src, '');
	assert.equal(placeholderState.progress, 15);

	const failedState = resolveWatchPlaybackState(
		{
			status: 'FAILED',
			processing: { error: 'Corrupt video stream' },
		},
		cdn,
	);
	assert.equal(failedState.mode, 'failed');
	assert.equal(failedState.errorMessage, 'Corrupt video stream');
});

test('WatchPage integrates resolveWatchPlaybackState, resolveRuntimeHlsFallback, placeholder, and failed retry UI', () => {
	assert.match(watchPageSource, /resolveWatchPlaybackState/);
	assert.match(watchPageSource, /resolveRuntimeHlsFallback/);
	assert.match(watchPageSource, /resolveWatchAutoPlayOnLoad/);
	assert.match(watchPageSource, /autoplayOnLoad:\s*true/);
	assert.match(watchPageSource, /autoPlay=\{autoPlayOnLoad\}/);
	assert.match(watchPageSource, /playbackState\.mode === 'progressive-fallback'/);
	assert.match(watchPageSource, /watch-processing-placeholder/);
	assert.match(watchPageSource, /watch-failed-stage/);
	assert.match(watchPageSource, /useRetryVideoTranscode/);
});

test('resolveWatchAutoPlayOnLoad enables autoplay on in-app PUSH/Up Next transitions and disables it on direct load/refresh', () => {
	// Direct URL load, refresh (even if route state persisted), or Back/Forward -> false
	assert.equal(
		resolveWatchAutoPlayOnLoad({ navigationType: 'POP', locationState: null }),
		false,
	);
	assert.equal(
		resolveWatchAutoPlayOnLoad({
			navigationType: 'POP',
			locationState: { autoplayOnLoad: true },
		}),
		false,
	);

	// Standard in-app navigation via video link -> true
	assert.equal(
		resolveWatchAutoPlayOnLoad({ navigationType: 'PUSH', locationState: null }),
		true,
	);

	// Explicit Up Next / route state overrides
	assert.equal(
		resolveWatchAutoPlayOnLoad({
			navigationType: 'PUSH',
			locationState: { autoplayOnLoad: true },
		}),
		true,
	);
	assert.equal(
		resolveWatchAutoPlayOnLoad({
			navigationType: 'PUSH',
			locationState: { autoplayOnLoad: false },
		}),
		false,
	);
	assert.equal(
		resolveWatchAutoPlayOnLoad({
			navigationType: 'REPLACE',
			locationState: { autoplayOnLoad: true },
		}),
		true,
	);
	assert.equal(
		resolveWatchAutoPlayOnLoad({
			navigationType: 'REPLACE',
			locationState: null,
		}),
		false,
	);
});
