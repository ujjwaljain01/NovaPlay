import test from 'node:test';
import assert from 'node:assert/strict';
import { getCdnBaseUrl, resolveCdnUrl } from '../src/lib/cdn.ts';
import {
	hasValidMp4FtypBytes,
	validateMp4Header,
} from '../src/lib/mp4-validation.ts';
import { EnrichedVideoSchema } from '../src/features/videos/types/video.schemas.ts';
import {
	resolveRuntimeHlsFallback,
	resolveWatchPlaybackState,
} from '../src/features/videos/utils/watch-playback.ts';
import { DEFAULT_THUMBNAIL_URL } from '../src/lib/media-fallback.ts';
import { API } from '../src/api/endpoints.ts';

const VALID_ID = '65f000000000000000000123';
const CDN = 'https://cdn.novaplay.io';

test('getCdnBaseUrl and resolveCdnUrl resolve relative keys with duplicate-slash stripping and null safety', () => {
	assert.equal(
		getCdnBaseUrl({ VITE_CDN_URL: 'https://cdn.novaplay.io/' }),
		CDN,
	);
	assert.equal(
		getCdnBaseUrl({ VITE_R2_PUBLIC_URL: 'https://r2.novaplay.io/' }),
		'https://r2.novaplay.io',
	);
	assert.equal(
		resolveCdnUrl(`/videos/${VALID_ID}//hls/master.m3u8`, 'https://cdn.novaplay.io///'),
		`${CDN}/videos/${VALID_ID}/hls/master.m3u8`,
	);
	assert.equal(
		resolveCdnUrl(`${CDN}/videos/${VALID_ID}/raw/source.mp4`, 'https://other.io'),
		`${CDN}/videos/${VALID_ID}/raw/source.mp4`,
	);
	assert.equal(resolveCdnUrl('', CDN), '');
	assert.equal(resolveCdnUrl(null, CDN), '');
	assert.equal(resolveCdnUrl(undefined, CDN), '');
});

test('hasValidMp4FtypBytes and validateMp4Header accept valid ISO BMFF MP4 and reject spoofed/QuickTime files', async () => {
	const mp4Bytes = new Uint8Array([
		0x00, 0x00, 0x00, 0x18,
		0x66, 0x74, 0x79, 0x70, // ftyp
		0x69, 0x73, 0x6f, 0x6d, // isom
	]);
	assert.equal(hasValidMp4FtypBytes(mp4Bytes), true);

	const validFile = new File([mp4Bytes, new Uint8Array(64)], 'clip.mp4', {
		type: 'video/mp4',
	});
	const okResult = await validateMp4Header(validFile);
	assert.equal(okResult.valid, true);

	const pngFile = new File(
		[new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d])],
		'fake.mp4',
		{ type: 'video/mp4' },
	);
	const pngResult = await validateMp4Header(pngFile);
	assert.equal(pngResult.valid, false);
	assert.match(pngResult.reason ?? '', /Invalid MP4/);

	const movBytes = new Uint8Array([
		0x00, 0x00, 0x00, 0x14,
		0x66, 0x74, 0x79, 0x70,
		0x71, 0x74, 0x20, 0x20, // qt
	]);
	assert.equal(hasValidMp4FtypBytes(movBytes), false);
});

test('EnrichedVideoSchema parses unified CMAF lifecycle fields including QUEUED and root thumbnailKey', () => {
	const base = {
		_id: VALID_ID,
		title: 'Test Video',
		description: 'Desc',
		owner: { _id: 'u1', username: 'u1', fullName: 'User 1' },
		createdAt: '2026-01-01T00:00:00.000Z',
		updatedAt: '2026-01-01T00:00:00.000Z',
	};

	const queuedParsed = EnrichedVideoSchema.parse({
		...base,
		status: 'QUEUED',
		thumbnailKey: null,
		thumbnailUrl: null,
		hlsUrl: null,
		fallbackVideoUrl: `${CDN}/videos/${VALID_ID}/raw/source.mp4`,
		availableResolutions: [],
		source: {
			s3Key: `videos/${VALID_ID}/raw/source.mp4`,
			mimeType: 'video/mp4',
			isWebPlayable: true,
			durationSec: 32,
		},
		playback: {
			hlsManifestKey: null,
			availableResolutions: [],
			packaging: 'CMAF',
		},
		processing: {
			jobId: 'job-1',
			progress: 0,
			error: null,
		},
	});
	assert.equal(queuedParsed.status, 'QUEUED');
	assert.equal(queuedParsed.thumbnailKey, null);
	assert.equal(queuedParsed.thumbnailUrl, null);
	assert.equal(queuedParsed.source?.isWebPlayable, true);
	assert.equal(queuedParsed.fallbackVideoUrl, `${CDN}/videos/${VALID_ID}/raw/source.mp4`);
	assert.deepEqual(queuedParsed.availableResolutions, []);
});

test('resolveWatchPlaybackState handles READY HLS, QUEUED/PROCESSING fallback, processing placeholder, and FAILED', () => {
	const ready = resolveWatchPlaybackState(
		{
			status: 'READY',
			thumbnailUrl: `${CDN}/videos/thumbnails/t1.jpg`,
			hlsUrl: `${CDN}/videos/${VALID_ID}/hls/master.m3u8`,
			fallbackVideoUrl: `${CDN}/videos/${VALID_ID}/raw/clip.mp4`,
			availableResolutions: [1080, 720, 480],
			source: { s3Key: `videos/${VALID_ID}/raw/clip.mp4`, isWebPlayable: true },
		},
		CDN,
	);
	assert.equal(ready.mode, 'hls');
	assert.equal(ready.src, `${CDN}/videos/${VALID_ID}/hls/master.m3u8`);
	assert.equal(ready.fallbackSrc, `${CDN}/videos/${VALID_ID}/raw/clip.mp4`);
	assert.equal(ready.hasFallenBack, false);
	assert.equal(ready.poster, `${CDN}/videos/thumbnails/t1.jpg`);
	assert.deepEqual(ready.availableResolutions, [1080, 720, 480]);

	const queuedFallback = resolveWatchPlaybackState(
		{
			status: 'QUEUED',
			thumbnailUrl: null,
			hlsUrl: null,
			fallbackVideoUrl: `${CDN}/videos/${VALID_ID}/raw/clip.mp4`,
			source: { s3Key: `videos/${VALID_ID}/raw/clip.mp4`, isWebPlayable: true },
			processing: { progress: 0 },
		},
		CDN,
	);
	assert.equal(queuedFallback.mode, 'progressive-fallback');
	assert.equal(queuedFallback.src, `${CDN}/videos/${VALID_ID}/raw/clip.mp4`);
	assert.equal(queuedFallback.poster, DEFAULT_THUMBNAIL_URL);
	assert.equal(queuedFallback.isProcessing, true);

	const processingPlaceholder = resolveWatchPlaybackState(
		{
			status: 'PROCESSING',
			thumbnailUrl: null,
			source: { s3Key: `videos/${VALID_ID}/raw/clip.mp4`, isWebPlayable: false },
			processing: { progress: 42 },
		},
		CDN,
	);
	assert.equal(processingPlaceholder.mode, 'processing-placeholder');
	assert.equal(processingPlaceholder.src, '');
	assert.equal(processingPlaceholder.poster, DEFAULT_THUMBNAIL_URL);
	assert.equal(processingPlaceholder.progress, 42);
	assert.equal(processingPlaceholder.isProcessing, true);

	const failed = resolveWatchPlaybackState(
		{
			status: 'FAILED',
			processing: { error: 'Corrupt stream' },
		},
		CDN,
	);
	assert.equal(failed.mode, 'failed');
	assert.equal(failed.errorMessage, 'Corrupt stream');
});

test('resolveRuntimeHlsFallback performs single-attempt HLS->fallback transition and guards against looping', () => {
	const initialHls = resolveWatchPlaybackState(
		{
			status: 'READY',
			hlsUrl: `${CDN}/videos/${VALID_ID}/hls/master.m3u8`,
			fallbackVideoUrl: `${CDN}/videos/${VALID_ID}/raw/clip.mp4`,
			source: { s3Key: `videos/${VALID_ID}/raw/clip.mp4`, isWebPlayable: true },
		},
		CDN,
	);

	// First fatal HLS error -> progressive-fallback
	const fallenBack = resolveRuntimeHlsFallback(initialHls, 'manifestLoadError');
	assert.equal(fallenBack.mode, 'progressive-fallback');
	assert.equal(fallenBack.src, `${CDN}/videos/${VALID_ID}/raw/clip.mp4`);
	assert.equal(fallenBack.fallbackSrc, null);
	assert.equal(fallenBack.hasFallenBack, true);

	// Second fatal error (double failure) -> failed state, no looping
	const doubleFailed = resolveRuntimeHlsFallback(fallenBack, 'Media decode error');
	assert.equal(doubleFailed.mode, 'failed');
	assert.equal(doubleFailed.src, '');
	assert.equal(doubleFailed.hasFallenBack, true);
	assert.equal(doubleFailed.errorMessage, 'Media decode error');

	// Calling again stays failed without looping
	const stayedFailed = resolveRuntimeHlsFallback(doubleFailed, 'Another error');
	assert.equal(stayedFailed.mode, 'failed');
	assert.equal(stayedFailed.src, '');

	// HLS with no fallbackVideoUrl -> immediate failed
	const noFallbackHls = resolveWatchPlaybackState(
		{
			status: 'READY',
			hlsUrl: `${CDN}/videos/${VALID_ID}/hls/master.m3u8`,
			fallbackVideoUrl: null,
			source: { isWebPlayable: false },
		},
		CDN,
	);
	const immediateFail = resolveRuntimeHlsFallback(noFallbackHls, 'No fallback');
	assert.equal(immediateFail.mode, 'failed');
	assert.equal(immediateFail.errorMessage, 'No fallback');
});

test('API.videos exposes uploadUrl, uploadComplete, status, and retry endpoints', () => {
	assert.equal(API.videos.uploadUrl, '/videos/upload-url');
	assert.equal(API.videos.uploadComplete('v1'), '/videos/v1/upload-complete');
	assert.equal(API.videos.status('v1'), '/videos/v1/status');
	assert.equal(API.videos.retry('v1'), '/videos/v1/retry');
});
