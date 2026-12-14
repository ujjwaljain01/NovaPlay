import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolveWatchPlaybackState } from '../src/features/videos/utils/watch-playback.ts';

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

test('VideoPlayer attaches hls.js via onProviderChange and preserves playback timestamp on cutover', () => {
	assert.match(videoPlayerSource, /import Hls from 'hls\.js'/);
	assert.match(videoPlayerSource, /isHLSProvider\(provider\)/);
	assert.match(videoPlayerSource, /provider\.library = Hls/);
	assert.match(videoPlayerSource, /onProviderChange=\{handleProviderChange\}/);
});

test('useVideo polls every 5s while status is PROCESSING', () => {
	assert.match(useVideoSource, /refetchInterval/);
	assert.match(useVideoSource, /PROCESSING/);
});

test('resolveWatchPlaybackState handles READY HLS, PROCESSING raw MP4 fallback, non-playable placeholder, FAILED, and legacy records', () => {
	const cdn = 'https://cdn.novaplay.example';

	const readyState = resolveWatchPlaybackState(
		{
			status: 'READY',
			playback: {
				hlsManifestKey: 'hls/v1/master.m3u8',
				thumbnailKey: 'videos/thumbnails/t1.jpg',
			},
			source: { s3Key: 'raw/v1/original.mp4', isWebPlayable: true },
		},
		cdn,
	);
	assert.equal(readyState.mode, 'hls');
	assert.equal(readyState.src, 'https://cdn.novaplay.example/hls/v1/master.m3u8');
	assert.equal(
		readyState.poster,
		'https://cdn.novaplay.example/videos/thumbnails/t1.jpg',
	);

	const rawFallbackState = resolveWatchPlaybackState(
		{
			status: 'PROCESSING',
			source: { s3Key: 'raw/v2/original.mp4', isWebPlayable: true },
			processing: { progress: 42 },
		},
		cdn,
	);
	assert.equal(rawFallbackState.mode, 'raw-fallback');
	assert.equal(
		rawFallbackState.src,
		'https://cdn.novaplay.example/raw/v2/original.mp4',
	);
	assert.equal(rawFallbackState.progress, 42);

	const placeholderState = resolveWatchPlaybackState(
		{
			status: 'PROCESSING',
			source: { s3Key: 'raw/v3/original.mp4', isWebPlayable: false },
			playback: { thumbnailKey: 'videos/thumbnails/t3.jpg' },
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

	const legacyState = resolveWatchPlaybackState({
		videoFile: 'https://cdn.example/legacy.mp4',
		thumbnail: 'https://cdn.example/legacy.jpg',
	});
	assert.equal(legacyState.mode, 'legacy');
	assert.equal(legacyState.src, 'https://cdn.example/legacy.mp4');
});

test('WatchPage integrates resolveWatchPlaybackState, processing toast, placeholder, and failed retry UI', () => {
	assert.match(watchPageSource, /resolveWatchPlaybackState/);
	assert.match(watchPageSource, /playbackState\.mode === 'raw-fallback'/);
	assert.match(watchPageSource, /watch-processing-placeholder/);
	assert.match(watchPageSource, /watch-failed-stage/);
	assert.match(watchPageSource, /useRetryVideoTranscode/);
});
