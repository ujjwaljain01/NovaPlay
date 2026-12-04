import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('CommentInput renders an explicit visually hidden label wired via unique useId htmlFor/id', () => {
	const commentInputSource = readFileSync(
		new URL('../src/features/comments/components/CommentInput.tsx', import.meta.url),
		'utf8',
	);

	assert.match(commentInputSource, /const textareaId = useId\(\);/);
	assert.match(commentInputSource, /const errorId = useId\(\);/);
	assert.match(
		commentInputSource,
		/<Label\s+htmlFor=\{textareaId\}\s+className="sr-only"/,
	);
	assert.match(commentInputSource, /<Textarea[\s\S]*?id=\{textareaId\}/);
});

test('CommentInput associates validation/mutation errors with aria-invalid, aria-describedby, and role="alert"', () => {
	const commentInputSource = readFileSync(
		new URL('../src/features/comments/components/CommentInput.tsx', import.meta.url),
		'utf8',
	);

	assert.match(commentInputSource, /aria-invalid=\{Boolean\(activeError\)\}/);
	assert.match(
		commentInputSource,
		/aria-describedby=\{activeError \? errorId : undefined\}/,
	);
	assert.match(commentInputSource, /<FormMessage\s+id=\{errorId\}/);
	assert.match(commentInputSource, /aria-busy=\{isPending\}/);
});
