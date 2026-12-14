import test from 'node:test';
import assert from 'node:assert/strict';
import {
	R2DirectUploadError,
	uploadMediaToR2,
} from '../src/lib/r2-upload.ts';
import { uploadVideoWithCmafPipeline } from '../src/lib/cmaf-upload.ts';

const makeFakeFile = (name = 'avatar.png', type = 'image/png', size = 2048) =>
	new File(['test-bytes'], name, { type });

test('uploadMediaToR2 happy path completes direct PUT without fallback', async () => {
	let presignCalls = 0;
	let directCalls = 0;
	let fallbackCalls = 0;

	const result = await uploadMediaToR2(
		{ file: makeFakeFile(), uploadType: 'avatar' },
		{
			requestPresignedUrl: async (params) => {
				presignCalls += 1;
				assert.equal(params.fileSize, 10);
				assert.equal(params.uploadType, 'avatar');
				return {
					uploadUrl: 'https://r2.example/put-1',
					publicId: 'user/avatars/1.png',
					publicUrl: 'https://cdn.example/user/avatars/1.png',
				};
			},
			uploadDirectPut: async ({ uploadUrl }) => {
				directCalls += 1;
				assert.equal(uploadUrl, 'https://r2.example/put-1');
			},
			uploadViaFallback: async () => {
				fallbackCalls += 1;
				return { publicId: 'bad', publicUrl: 'bad' };
			},
			sleep: async () => {},
		},
	);

	assert.equal(presignCalls, 1);
	assert.equal(directCalls, 1);
	assert.equal(fallbackCalls, 0);
	assert.deepEqual(result, {
		publicId: 'user/avatars/1.png',
		publicUrl: 'https://cdn.example/user/avatars/1.png',
	});
});

test('uploadMediaToR2 rejects pre-upload 400 validation errors without retry or fallback', async () => {
	let fallbackCalls = 0;
	const validationError = new Error('Unsupported fileType');

	await assert.rejects(
		() =>
			uploadMediaToR2(
				{ file: makeFakeFile('bad.exe', 'application/x-msdownload'), uploadType: 'avatar' },
				{
					requestPresignedUrl: async () => {
						const err = new Error('Unsupported fileType');
						err.response = { status: 400, data: { message: 'Unsupported fileType' } };
						throw err;
					},
					uploadDirectPut: async () => {},
					uploadViaFallback: async () => {
						fallbackCalls += 1;
						return { publicId: '', publicUrl: '' };
					},
					sleep: async () => {},
				},
			),
		/Unsupported fileType/,
	);

	assert.equal(fallbackCalls, 0);
});

test('uploadMediaToR2 retries transient errors with exponential backoff and refreshes expired 403 presigned URLs', async () => {
	const sleepDelays = [];
	const signedUrls = [];
	let attempt = 0;

	const result = await uploadMediaToR2(
		{
			file: makeFakeFile('video.mp4', 'video/mp4'),
			uploadType: 'video',
			maxDirectRetries: 2,
			baseBackoffMs: 200,
		},
		{
			requestPresignedUrl: async () => {
				const idx = signedUrls.length + 1;
				const url = `https://r2.example/put-${idx}`;
				signedUrls.push(url);
				return {
					uploadUrl: url,
					publicId: `videos/raw/${idx}.mp4`,
					publicUrl: `https://cdn.example/videos/raw/${idx}.mp4`,
				};
			},
			uploadDirectPut: async ({ uploadUrl }) => {
				attempt += 1;
				if (attempt === 1) {
					throw new R2DirectUploadError('Network error', {
						statusCode: 0,
						isTransient: true,
					});
				}
				if (attempt === 2) {
					throw new R2DirectUploadError('Presigned URL expired', {
						statusCode: 403,
						isTransient: true,
						isExpiredPresign: true,
					});
				}
				assert.equal(uploadUrl, 'https://r2.example/put-2');
			},
			uploadViaFallback: async () => {
				throw new Error('Fallback should not run');
			},
			sleep: async (ms) => {
				sleepDelays.push(ms);
			},
		},
	);

	assert.deepEqual(sleepDelays, [200, 400]);
	assert.equal(signedUrls.length, 2);
	assert.equal(result.publicId, 'videos/raw/2.mp4');
});

test('uploadMediaToR2 falls back to backend proxy when direct PUT retries are exhausted', async () => {
	let directAttempts = 0;
	let fallbackCalls = 0;

	const result = await uploadMediaToR2(
		{
			file: makeFakeFile('cover.webp', 'image/webp'),
			uploadType: 'coverImage',
			maxDirectRetries: 2,
		},
		{
			requestPresignedUrl: async () => ({
				uploadUrl: 'https://r2.example/cors-blocked',
				publicId: 'user/coverImages/unused.webp',
				publicUrl: 'https://cdn.example/user/coverImages/unused.webp',
			}),
			uploadDirectPut: async () => {
				directAttempts += 1;
				throw new R2DirectUploadError('CORS / network failure');
			},
			uploadViaFallback: async ({ uploadType }) => {
				fallbackCalls += 1;
				assert.equal(uploadType, 'coverImage');
				return {
					publicId: 'user/coverImages/fallback.webp',
					publicUrl: 'https://cdn.example/user/coverImages/fallback.webp',
				};
			},
			sleep: async () => {},
		},
	);

	assert.equal(directAttempts, 3);
	assert.equal(fallbackCalls, 1);
	assert.equal(result.publicUrl, 'https://cdn.example/user/coverImages/fallback.webp');
});

test('uploadMediaToR2 surfaces clean error when both direct PUT and proxy fallback fail', async () => {
	await assert.rejects(
		() =>
			uploadMediaToR2(
				{
					file: makeFakeFile('thumb.jpg', 'image/jpeg'),
					uploadType: 'thumbnail',
					maxDirectRetries: 1,
				},
				{
					requestPresignedUrl: async () => ({
						uploadUrl: 'https://r2.example/fail',
						publicId: 'videos/thumbnails/fail.jpg',
						publicUrl: 'https://cdn.example/videos/thumbnails/fail.jpg',
					}),
					uploadDirectPut: async () => {
						throw new R2DirectUploadError('Network error');
					},
					uploadViaFallback: async () => {
						const err = new Error('Proxy upload failed');
						err.response = {
							status: 502,
							data: { message: 'R2 proxy upload failed cleanly' },
						};
						throw err;
					},
					sleep: async () => {},
				},
			),
		/R2 proxy upload failed cleanly/,
	);
});

test('uploadMediaToR2 aborts immediately without retries or fallback on AbortSignal', async () => {
	const controller = new AbortController();
	let directAttempts = 0;
	let fallbackCalls = 0;

	await assert.rejects(
		() =>
			uploadMediaToR2(
				{
					file: makeFakeFile('video.mp4', 'video/mp4'),
					uploadType: 'video',
					signal: controller.signal,
				},
				{
					requestPresignedUrl: async () => ({
						uploadUrl: 'https://r2.example/abort',
						publicId: 'videos/raw/abort.mp4',
						publicUrl: 'https://cdn.example/videos/raw/abort.mp4',
					}),
					uploadDirectPut: async () => {
						directAttempts += 1;
						controller.abort();
						throw new DOMException('Upload aborted', 'AbortError');
					},
					uploadViaFallback: async () => {
						fallbackCalls += 1;
						return { publicId: '', publicUrl: '' };
					},
					sleep: async () => {},
				},
			),
		(err) => err instanceof DOMException && err.name === 'AbortError',
	);

	assert.equal(directAttempts, 1);
	assert.equal(fallbackCalls, 0);
});

test('uploadVideoWithCmafPipeline blocks spoofed MP4 before requesting presigned URL', async () => {
	const spoofFile = new File(['not-an-mp4-file-at-all'], 'spoof.mp4', {
		type: 'video/mp4',
	});
	const thumbFile = new File(['img'], 'thumb.jpg', { type: 'image/jpeg' });
	let uploadUrlRequested = false;

	await assert.rejects(
		() =>
			uploadVideoWithCmafPipeline(
				{
					title: 'Spoof',
					description: 'Desc',
					isPublished: true,
					videoFile: spoofFile,
					thumbnail: thumbFile,
					durationSec: 10,
				},
				{
					requestRawVideoUploadUrl: async () => {
						uploadUrlRequested = true;
						throw new Error('Should not be called');
					},
				},
			),
		/Invalid MP4 file header/,
	);

	assert.equal(uploadUrlRequested, false);
});

test('uploadVideoWithCmafPipeline executes upload-url, PUT original.mp4 + thumbnail, and upload-complete', async () => {
	const mp4Bytes = new Uint8Array([
		0x00, 0x00, 0x00, 0x18,
		0x66, 0x74, 0x79, 0x70,
		0x69, 0x73, 0x6f, 0x6d,
		0x00, 0x00, 0x02, 0x00,
	]);
	const mp4File = new File([mp4Bytes], 'demo.mp4', { type: 'video/mp4' });
	const thumbFile = new File(['thumb-bytes'], 'thumb.jpg', { type: 'image/jpeg' });

	const calls = [];
	const result = await uploadVideoWithCmafPipeline(
		{
			title: '  Instant Play Demo  ',
			description: '  CMAF test  ',
			isPublished: true,
			videoFile: mp4File,
			thumbnail: thumbFile,
			durationSec: 25,
			onFinalizing: () => calls.push('finalizing'),
		},
		{
			requestRawVideoUploadUrl: async (payload) => {
				calls.push({ step: 'upload-url', payload });
				return {
					videoId: 'vid_999',
					s3Key: 'raw/vid_999/original.mp4',
					uploadUrl: 'https://r2.example/raw/vid_999/original.mp4',
				};
			},
			uploadRawVideoPut: async ({ uploadUrl, contentType }) => {
				calls.push({ step: 'put-video', uploadUrl, contentType });
			},
			uploadThumbnail: async ({ uploadType }) => {
				calls.push({ step: 'put-thumb', uploadType });
				return {
					publicId: 'videos/thumbnails/t.jpg',
					publicUrl: 'https://cdn.example/videos/thumbnails/t.jpg',
				};
			},
			completeVideoUpload: async (videoId, payload) => {
				calls.push({ step: 'upload-complete', videoId, payload });
				return {
					videoId,
					s3Key: 'raw/vid_999/original.mp4',
					status: 'PROCESSING',
					jobId: 'job-1',
					rawUrl: 'https://cdn.example/raw/vid_999/original.mp4',
					video: {
						_id: videoId,
						title: payload.title ?? '',
						description: payload.description ?? '',
						thumbnail: 'https://cdn.example/videos/thumbnails/t.jpg',
						status: 'PROCESSING',
						source: {
							s3Key: 'raw/vid_999/original.mp4',
							isWebPlayable: true,
						},
						owner: { _id: 'u1', fullName: 'User', username: 'u1', avatar: '' },
						duration: 25,
						views: 0,
						isPublished: true,
						createdAt: '2026-01-01T00:00:00.000Z',
						updatedAt: '2026-01-01T00:00:00.000Z',
					},
				};
			},
		},
	);

	assert.equal(result.status, 'PROCESSING');
	assert.equal(result.video.source?.isWebPlayable, true);
	assert.equal(calls[0].step, 'upload-url');
	assert.equal(calls[0].payload.fileType, 'video/mp4');
	assert.ok(
		calls.some(
			(c) =>
				c.step === 'put-video' &&
				c.uploadUrl === 'https://r2.example/raw/vid_999/original.mp4' &&
				c.contentType === 'video/mp4',
		),
	);
	assert.ok(calls.includes('finalizing'));
	const completeCall = calls.find((c) => c.step === 'upload-complete');
	assert.equal(completeCall.videoId, 'vid_999');
	assert.equal(completeCall.payload.thumbnailKey, 'videos/thumbnails/t.jpg');
});
