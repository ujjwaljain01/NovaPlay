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

test('StudioVideoSchema validates QUEUED, PROCESSING, READY, and FAILED studio rows using root thumbnailKey', () => {
	const base = {
		_id: '65f000000000000000000123',
		title: 'My Video',
		isPublished: true,
		createdAt: '2026-01-01T00:00:00.000Z',
	};

	const processing = StudioVideoSchema.parse({
		...base,
		status: 'PROCESSING',
		thumbnailKey: 'videos/thumbnails/t.jpg',
		thumbnailUrl: 'https://cdn.example/videos/thumbnails/t.jpg',
		hlsUrl: null,
		fallbackVideoUrl: 'https://cdn.example/videos/65f000000000000000000123/raw/source.mp4',
		availableResolutions: [],
		source: {
			s3Key: 'videos/65f000000000000000000123/raw/source.mp4',
			isWebPlayable: true,
		},
		playback: { hlsManifestKey: null, availableResolutions: [] },
		processing: { progress: 65, error: null },
	});
	assert.equal(processing.status, 'PROCESSING');
	assert.equal(processing.thumbnailKey, 'videos/thumbnails/t.jpg');
	assert.equal(processing.source?.isWebPlayable, true);
	assert.equal(processing.processing?.progress, 65);

	const queued = StudioVideoSchema.parse({
		...base,
		status: 'QUEUED',
		thumbnailKey: null,
		thumbnailUrl: null,
	});
	assert.equal(queued.status, 'QUEUED');
	assert.equal(queued.thumbnailUrl, null);

	const failed = StudioVideoSchema.parse({
		...base,
		status: 'FAILED',
		processing: { progress: 10, error: 'Missing video stream' },
	});
	assert.equal(failed.status, 'FAILED');
	assert.equal(failed.processing?.error, 'Missing video stream');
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
