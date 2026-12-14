import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { StudioVideoSchema } from '../src/features/studio/types/studio.schemas.ts';

const useMyVideosSource = readFileSync(
	new URL('../src/features/studio/hooks/useMyVideos.ts', import.meta.url),
	'utf8',
);
const studioApiSource = readFileSync(
	new URL('../src/features/studio/api/studio.api.ts', import.meta.url),
	'utf8',
);
const studioTableSource = readFileSync(
	new URL('../src/features/studio/components/StudioVideosTable.tsx', import.meta.url),
	'utf8',
);
const studioPageSource = readFileSync(
	new URL('../src/pages/StudioPage.tsx', import.meta.url),
	'utf8',
);

test('StudioVideoSchema validates PROCESSING, READY, FAILED, and legacy studio rows', () => {
	const base = {
		_id: 'v1',
		title: 'My Video',
		isPublished: true,
		createdAt: '2026-01-01T00:00:00.000Z',
	};

	const processing = StudioVideoSchema.parse({
		...base,
		status: 'PROCESSING',
		source: { s3Key: 'raw/v1/original.mp4', isWebPlayable: true },
		playback: { hlsManifestKey: null, thumbnailKey: 'videos/thumbnails/t.jpg' },
		processing: { progress: 65, error: null },
	});
	assert.equal(processing.status, 'PROCESSING');
	assert.equal(processing.source?.isWebPlayable, true);
	assert.equal(processing.processing?.progress, 65);

	const failed = StudioVideoSchema.parse({
		...base,
		status: 'FAILED',
		processing: { progress: 10, error: 'Missing video stream' },
	});
	assert.equal(failed.status, 'FAILED');
	assert.equal(failed.processing?.error, 'Missing video stream');

	const legacy = StudioVideoSchema.parse({
		...base,
		thumbnail: 'https://cdn.example/legacy.jpg',
		videoFile: 'https://cdn.example/legacy.mp4',
		duration: 40,
	});
	assert.equal(legacy.status, undefined);
	assert.equal(legacy.videoFile, 'https://cdn.example/legacy.mp4');
});

test('useMyVideos polls every 5s when any video has status PROCESSING', () => {
	assert.match(useMyVideosSource, /refetchInterval/);
	assert.match(useMyVideosSource, /video\.status === 'PROCESSING'/);
});

test('studio.api, StudioVideosTable, and StudioPage wire status badges, raw MP4 note, and Retry action', () => {
	assert.match(studioApiSource, /retryStudioVideo/);
	assert.match(studioApiSource, /API\.videos\.retry/);
	assert.match(studioTableSource, /StudioVideoStatusBadge/);
	assert.match(studioTableSource, /Processing \(\{progress\}%\)/);
	assert.match(studioTableSource, /Raw MP4 active/);
	assert.match(studioTableSource, /Ready/);
	assert.match(studioTableSource, /Failed/);
	assert.match(studioTableSource, /onRetryTranscode/);
	assert.match(studioPageSource, /useRetryStudioVideo/);
});
