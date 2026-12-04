/**
 * Shared React Hook Form validation timing policy and mobile/autofill input
 * attributes for authentication forms.
 */
export const AUTH_FORM_VALIDATION_POLICY = {
	mode: 'onTouched',
	reValidateMode: 'onChange',
} as const;

export const LOGIN_FIELD_ATTRIBUTES = {
	email: {
		autoComplete: 'email',
		inputMode: 'email',
		enterKeyHint: 'next',
		autoCapitalize: 'none',
		spellCheck: false,
	},
	password: {
		autoComplete: 'current-password',
		enterKeyHint: 'go',
	},
} as const;

export const REGISTER_FIELD_ATTRIBUTES = {
	fullName: {
		autoComplete: 'name',
		enterKeyHint: 'next',
	},
	email: {
		autoComplete: 'email',
		inputMode: 'email',
		enterKeyHint: 'next',
		autoCapitalize: 'none',
		spellCheck: false,
	},
	username: {
		autoComplete: 'username',
		enterKeyHint: 'next',
		autoCapitalize: 'none',
		spellCheck: false,
	},
	password: {
		autoComplete: 'new-password',
		enterKeyHint: 'next',
	},
	confirmPassword: {
		autoComplete: 'new-password',
		enterKeyHint: 'done',
	},
} as const;
