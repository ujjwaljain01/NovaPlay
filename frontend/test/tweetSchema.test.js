import test from 'node:test';
import assert from 'node:assert/strict';
import {
	getTweetCharacterCount,
	tweetCreateSchema,
} from '../src/features/tweets/validation/tweet.schema.ts';

test('tweetCreateSchema rejects empty or whitespace-only content', () => {
	assert.equal(tweetCreateSchema.safeParse({ content: '' }).success, false);
	assert.equal(tweetCreateSchema.safeParse({ content: '   \n\t  ' }).success, false);
});

test('tweetCreateSchema trims valid tweet content and supports hashtags', () => {
	const result = tweetCreateSchema.safeParse({
		content: '  Launching a new devlog today! #NovaPlay #devlog  ',
	});
	assert.equal(result.success, true);
	if (result.success) {
		assert.equal(
			result.data.content,
			'Launching a new devlog today! #NovaPlay #devlog',
		);
	}
});

test('tweetCreateSchema enforces 320 codepoint limit aligned with backend', () => {
	const exact320Emojis = '🚀'.repeat(320);
	assert.equal(getTweetCharacterCount(exact320Emojis), 320);
	assert.equal(
		tweetCreateSchema.safeParse({ content: exact320Emojis }).success,
		true,
	);

	const over320 = 'a'.repeat(321);
	assert.equal(tweetCreateSchema.safeParse({ content: over320 }).success, false);
});
