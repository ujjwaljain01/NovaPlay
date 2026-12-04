import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { zodResolver } from '@hookform/resolvers/zod';
import {
	AUTH_FORM_VALIDATION_POLICY,
	LOGIN_FIELD_ATTRIBUTES,
	REGISTER_FIELD_ATTRIBUTES,
} from '../src/components/auth/auth-form.config.ts';
import { loginSchema } from '../src/features/auth/validation/login.schema.ts';
import { registerSchema } from '../src/features/auth/validation/register.schema.ts';

/**
 * Simulates React Hook Form's mode: 'onTouched' + reValidateMode: 'onChange'
 * contract with zodResolver so validation timing can be verified directly.
 */
function createTouchedValidationHarness(schema, initialValues) {
	const resolver = zodResolver(schema);
	const values = { ...initialValues };
	const touched = new Set();
	let errors = {};

	async function validateAll() {
		const res = await resolver(values, undefined, { fields: {}, shouldUseNativeValidation: false });
		return res.errors ?? {};
	}

	return {
		async change(field, value) {
			values[field] = value;
			if (!touched.has(field)) {
				return errors;
			}
			const nextErrors = await validateAll();
			if (nextErrors[field]) {
				errors = { ...errors, [field]: nextErrors[field] };
			} else {
				const rest = { ...errors };
				delete rest[field];
				errors = rest;
			}
			return errors;
		},
		async blur(field) {
			touched.add(field);
			const nextErrors = await validateAll();
			if (nextErrors[field]) {
				errors = { ...errors, [field]: nextErrors[field] };
			} else {
				const rest = { ...errors };
				delete rest[field];
				errors = rest;
			}
			return errors;
		},
		getErrors() {
			return errors;
		},
	};
}

test('AUTH_FORM_VALIDATION_POLICY enforces onTouched + onChange revalidation across LoginForm and RegisterForm', () => {
	assert.deepEqual(AUTH_FORM_VALIDATION_POLICY, {
		mode: 'onTouched',
		reValidateMode: 'onChange',
	});

	const loginSource = readFileSync(
		new URL('../src/components/auth/login/LoginForm.tsx', import.meta.url),
		'utf8',
	);
	const registerSource = readFileSync(
		new URL('../src/components/auth/register/RegisterForm.tsx', import.meta.url),
		'utf8',
	);

	assert.match(loginSource, /\.\.\.AUTH_FORM_VALIDATION_POLICY/);
	assert.match(registerSource, /\.\.\.AUTH_FORM_VALIDATION_POLICY/);
	assert.equal(/mode:\s*['"]onChange['"]/.test(registerSource), false);
});

test('onTouched + onChange suppresses errors before blur, shows error on blur, and clears on change once valid', async () => {
	const loginHarness = createTouchedValidationHarness(loginSchema, {
		email: '',
		password: '',
	});

	// Typing partial invalid email while untouched produces no error
	await loginHarness.change('email', 'not-an-email');
	assert.equal(loginHarness.getErrors().email, undefined);

	// Blurring triggers validation error
	await loginHarness.blur('email');
	assert.ok(loginHarness.getErrors().email?.message);

	// Fixing email after blur clears error immediately on change
	await loginHarness.change('email', 'alex@example.com');
	assert.equal(loginHarness.getErrors().email, undefined);

	const registerHarness = createTouchedValidationHarness(registerSchema, {
		fullName: '',
		email: '',
		username: '',
		password: '',
		confirmPassword: '',
	});

	await registerHarness.change('username', 'A');
	assert.equal(registerHarness.getErrors().username, undefined);

	await registerHarness.blur('username');
	assert.ok(registerHarness.getErrors().username?.message);

	await registerHarness.change('username', 'alex_rivera');
	assert.equal(registerHarness.getErrors().username, undefined);
});

test('LoginForm and RegisterForm inputs declare required autoComplete, inputMode, enterKeyHint, and ARIA attributes', () => {
	assert.equal(LOGIN_FIELD_ATTRIBUTES.email.autoComplete, 'email');
	assert.equal(LOGIN_FIELD_ATTRIBUTES.email.inputMode, 'email');
	assert.equal(LOGIN_FIELD_ATTRIBUTES.email.enterKeyHint, 'next');
	assert.equal(LOGIN_FIELD_ATTRIBUTES.password.autoComplete, 'current-password');
	assert.equal(LOGIN_FIELD_ATTRIBUTES.password.enterKeyHint, 'go');

	assert.equal(REGISTER_FIELD_ATTRIBUTES.fullName.autoComplete, 'name');
	assert.equal(REGISTER_FIELD_ATTRIBUTES.fullName.enterKeyHint, 'next');
	assert.equal(REGISTER_FIELD_ATTRIBUTES.email.autoComplete, 'email');
	assert.equal(REGISTER_FIELD_ATTRIBUTES.email.inputMode, 'email');
	assert.equal(REGISTER_FIELD_ATTRIBUTES.email.enterKeyHint, 'next');
	assert.equal(REGISTER_FIELD_ATTRIBUTES.username.autoComplete, 'username');
	assert.equal(REGISTER_FIELD_ATTRIBUTES.username.enterKeyHint, 'next');
	assert.equal(REGISTER_FIELD_ATTRIBUTES.password.autoComplete, 'new-password');
	assert.equal(REGISTER_FIELD_ATTRIBUTES.password.enterKeyHint, 'next');
	assert.equal(REGISTER_FIELD_ATTRIBUTES.confirmPassword.autoComplete, 'new-password');
	assert.equal(REGISTER_FIELD_ATTRIBUTES.confirmPassword.enterKeyHint, 'done');

	const loginSource = readFileSync(
		new URL('../src/components/auth/login/LoginForm.tsx', import.meta.url),
		'utf8',
	);
	const accountStepSource = readFileSync(
		new URL('../src/components/auth/register/steps/AccountStep.tsx', import.meta.url),
		'utf8',
	);
	const securityStepSource = readFileSync(
		new URL('../src/components/auth/register/steps/SecurityStep.tsx', import.meta.url),
		'utf8',
	);
	const formMessageSource = readFileSync(
		new URL('../src/components/form/FormMessage.tsx', import.meta.url),
		'utf8',
	);

	assert.match(loginSource, /\.\.\.LOGIN_FIELD_ATTRIBUTES\.email/);
	assert.match(loginSource, /\.\.\.LOGIN_FIELD_ATTRIBUTES\.password/);
	assert.match(loginSource, /aria-invalid=\{Boolean\(errors\.email\)\}/);
	assert.match(loginSource, /aria-describedby=\{errors\.email \? 'login-email-error' : undefined\}/);

	assert.match(accountStepSource, /\.\.\.REGISTER_FIELD_ATTRIBUTES\.fullName/);
	assert.match(accountStepSource, /\.\.\.REGISTER_FIELD_ATTRIBUTES\.email/);
	assert.match(accountStepSource, /\.\.\.REGISTER_FIELD_ATTRIBUTES\.username/);
	assert.match(accountStepSource, /aria-invalid=\{Boolean\(errors\.username\)\}/);

	assert.match(securityStepSource, /\.\.\.REGISTER_FIELD_ATTRIBUTES\.password/);
	assert.match(securityStepSource, /\.\.\.REGISTER_FIELD_ATTRIBUTES\.confirmPassword/);
	assert.match(securityStepSource, /aria-invalid=\{Boolean\(errors\.confirmPassword\)\}/);

	assert.match(formMessageSource, /role="alert"/);
	assert.match(formMessageSource, /id=\{id\}/);
});
