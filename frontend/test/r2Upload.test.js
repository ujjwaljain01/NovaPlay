import test from 'node:test';
import assert from 'node:assert/strict';
import {
	R2DirectUploadError,
	uploadMediaToR2,
} from '../src/lib/r2-upload.ts';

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
