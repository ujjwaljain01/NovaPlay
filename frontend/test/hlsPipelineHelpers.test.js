import test from 'node:test';
import assert from 'node:assert/strict';
import { getCdnBaseUrl, resolveCdnUrl } from '../src/lib/cdn.ts';
import {
	hasValidMp4FtypBytes,
	validateMp4Header,
} from '../src/lib/mp4-validation.ts';
import { EnrichedVideoSchema } from '../src/features/videos/types/video.schemas.ts';
import { API } from '../src/api/endpoints.ts';

test('getCdnBaseUrl and resolveCdnUrl resolve relative keys against VITE_CDN_URL without mutating full URLs', () => {
	assert.equal(
		getCdnBaseUrl({ VITE_CDN_URL: 'https://cdn.novaplay.io/' }),
		'https://cdn.novaplay.io',
	);
	assert.equal(
		getCdnBaseUrl({ VITE_R2_PUBLIC_URL: 'https://r2.novaplay.io/' }),
		'https://r2.novaplay.io',
	);
	assert.equal(
		resolveCdnUrl('/hls/v1/master.m3u8', 'https://cdn.novaplay.io/'),
		'https://cdn.novaplay.io/hls/v1/master.m3u8',
	);
	assert.equal(
		resolveCdnUrl('https://cdn.novaplay.io/raw/v1/original.mp4', 'https://other.io'),
		'https://cdn.novaplay.io/raw/v1/original.mp4',
	);
	assert.equal(resolveCdnUrl('', 'https://cdn.novaplay.io'), '');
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

	// Spoofed PNG bytes
	const pngFile = new File(
		[new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d])],
		'fake.mp4',
		{ type: 'video/mp4' },
	);
	const pngResult = await validateMp4Header(pngFile);
	assert.equal(pngResult.valid, false);
	assert.match(pngResult.reason ?? '', /Invalid MP4/);

	// QuickTime .mov brand ('qt  ') spoofed as .mp4
	const movBytes = new Uint8Array([
		0x00, 0x00, 0x00, 0x14,
		0x66, 0x74, 0x79, 0x70,
		0x71, 0x74, 0x20, 0x20, // qt  
	]);
	assert.equal(hasValidMp4FtypBytes(movBytes), false);
});

test('EnrichedVideoSchema parses CMAF lifecycle fields and preserves legacy videoFile records', () => {
	const base = {
		_id: 'v1',
		title: 'Test Video',
		description: 'Desc',
		owner: { _id: 'u1', username: 'u1', fullName: 'User 1' },
		createdAt: '2026-01-01T00:00:00.000Z',
		updatedAt: '2026-01-01T00:00:00.000Z',
	};

	const processingParsed = EnrichedVideoSchema.parse({
		...base,
		status: 'PROCESSING',
		source: {
			s3Key: 'raw/v1/original.mp4',
			mimeType: 'video/mp4',
			isWebPlayable: true,
			durationSec: 32,
		},
		playback: {
			hlsManifestKey: null,
			thumbnailKey: 'videos/thumbnails/t.jpg',
			availableResolutions: [],
			packaging: 'CMAF',
		},
		processing: {
			jobId: 'job-1',
			progress: 40,
			error: null,
		},
	});
	assert.equal(processingParsed.status, 'PROCESSING');
	assert.equal(processingParsed.source?.isWebPlayable, true);
	assert.equal(processingParsed.processing?.progress, 40);

	const legacyParsed = EnrichedVideoSchema.parse({
		...base,
		videoFile: 'https://cdn.example/legacy.mp4',
		thumbnail: 'https://cdn.example/legacy.jpg',
		duration: 120,
	});
	assert.equal(legacyParsed.videoFile, 'https://cdn.example/legacy.mp4');
	assert.equal(legacyParsed.status, undefined);
});

test('API.videos exposes uploadUrl, uploadComplete, status, and retry endpoints', () => {
	assert.equal(API.videos.uploadUrl, '/videos/upload-url');
	assert.equal(API.videos.uploadComplete('v1'), '/videos/v1/upload-complete');
	assert.equal(API.videos.status('v1'), '/videos/v1/status');
	assert.equal(API.videos.retry('v1'), '/videos/v1/retry');
});
