import test from 'node:test';
import assert from 'node:assert/strict';
import { copyToClipboard, shareLink } from '../src/lib/share.ts';

test('shareLink uses navigator.share when available and skips clipboard on success', async () => {
	let sharedPayload = null;
	let clipboardCalled = false;

	const result = await shareLink({
		title: 'Sample Video',
		url: 'https://novaplay.test/watch/v1',
		navigatorObj: {
			share: async (data) => {
				sharedPayload = data;
			},
			clipboard: {
				writeText: async () => {
					clipboardCalled = true;
				},
			},
		},
	});

	assert.deepEqual(result, { status: 'shared' });
	assert.deepEqual(sharedPayload, {
		title: 'Sample Video',
		url: 'https://novaplay.test/watch/v1',
	});
	assert.equal(clipboardCalled, false);
});

test('shareLink returns aborted silently on AbortError without writing to clipboard', async () => {
	let clipboardCalled = false;

	const result = await shareLink({
		title: 'Sample Video',
		url: 'https://novaplay.test/watch/v1',
		navigatorObj: {
			share: async () => {
				const err = new Error('Share canceled');
				err.name = 'AbortError';
				throw err;
			},
			clipboard: {
				writeText: async () => {
					clipboardCalled = true;
				},
			},
		},
	});

	assert.deepEqual(result, { status: 'aborted' });
	assert.equal(clipboardCalled, false);
});

test('shareLink falls back to clipboard when Web Share is unavailable or rejects with non-abort error', async () => {
	const copiedTexts = [];

	const unavailableResult = await shareLink({
		url: 'https://novaplay.test/watch/v1',
		navigatorObj: {
			clipboard: {
				writeText: async (text) => {
					copiedTexts.push(text);
				},
			},
		},
	});
	assert.deepEqual(unavailableResult, { status: 'copied' });

	const nonAbortErrorResult = await shareLink({
		url: 'https://novaplay.test/watch/v2',
		navigatorObj: {
			share: async () => {
				const err = new Error('Not allowed');
				err.name = 'NotAllowedError';
				throw err;
			},
			clipboard: {
				writeText: async (text) => {
					copiedTexts.push(text);
				},
			},
		},
	});
	assert.deepEqual(nonAbortErrorResult, { status: 'copied' });
	assert.deepEqual(copiedTexts, [
		'https://novaplay.test/watch/v1',
		'https://novaplay.test/watch/v2',
	]);
});

test('copyToClipboard and shareLink report explicit failure when clipboard is unavailable or permission is denied', async () => {
	const unavailable = await copyToClipboard('https://novaplay.test/watch/v1', {});
	assert.deepEqual(unavailable, {
		status: 'failed',
		reason: 'clipboard_unavailable',
	});

	const denied = await shareLink({
		url: 'https://novaplay.test/watch/v1',
		navigatorObj: {
			clipboard: {
				writeText: async () => {
					const err = new Error('Clipboard permission denied');
					err.name = 'NotAllowedError';
					throw err;
				},
			},
		},
	});
	assert.deepEqual(denied, {
		status: 'failed',
		reason: 'clipboard_denied',
	});
});
