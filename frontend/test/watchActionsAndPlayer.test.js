import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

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
