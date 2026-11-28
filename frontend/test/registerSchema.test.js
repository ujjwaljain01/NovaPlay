import test from 'node:test';
import assert from 'node:assert/strict';
import { registerSchema } from '../src/features/auth/validation/register.schema.ts';

test('registerSchema accepts fullName, username, email, password, and matching confirmPassword without media', () => {
	const result = registerSchema.safeParse({
		fullName: 'Alex Rivera',
		username: 'alex_rivera',
		email: 'alex@example.com',
		password: 'Password1!',
		confirmPassword: 'Password1!',
	});

	assert.equal(result.success, true);
});

test('registerSchema rejects mismatched confirmPassword on confirmPassword field', () => {
	const result = registerSchema.safeParse({
		fullName: 'Alex Rivera',
		username: 'alex_rivera',
		email: 'alex@example.com',
		password: 'Password1!',
		confirmPassword: 'Password2!',
	});

	assert.equal(result.success, false);
	if (!result.success) {
		const paths = result.error.issues.map((issue) => issue.path.join('.'));
		assert.ok(paths.includes('confirmPassword'));
	}
});
