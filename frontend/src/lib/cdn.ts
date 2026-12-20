type EnvLike = Record<string, string | undefined>;

const isNonEmptyString = (value: unknown): value is string =>
	typeof value === 'string' && value.trim() !== '';

/**
 * Resolves the public CDN base URL from VITE_CDN_URL (falling back to VITE_R2_PUBLIC_URL).
 */
export const getCdnBaseUrl = (env?: EnvLike): string => {
	const metaEnv =
		env ??
		((import.meta as unknown as { env?: EnvLike })?.env ?? {});

	const candidate = isNonEmptyString(metaEnv.VITE_CDN_URL)
		? metaEnv.VITE_CDN_URL
		: isNonEmptyString(metaEnv.VITE_R2_PUBLIC_URL)
			? metaEnv.VITE_R2_PUBLIC_URL
			: '';

	return candidate.trim().replace(/\/+$/, '');
};

/**
 * Resolves a relative R2/CDN storage key against VITE_CDN_URL.
 * Leaves already-qualified HTTP(S) URLs untouched.
 */
export const resolveCdnUrl = (
	keyOrUrl?: string | null,
	baseUrl?: string,
): string => {
	if (!isNonEmptyString(keyOrUrl)) {
		return '';
	}

	const trimmed = keyOrUrl.trim();
	if (/^https?:\/\//i.test(trimmed)) {
		return trimmed;
	}

	const normalizedKey = trimmed
		.replace(/^\/+/, '')
		.replace(/\/{2,}/g, '/')
		.replace(/\/+$/, '');
	if (!normalizedKey) {
		return '';
	}

	const base = isNonEmptyString(baseUrl)
		? baseUrl.trim().replace(/\/+$/, '')
		: getCdnBaseUrl();

	return base ? `${base}/${normalizedKey}` : normalizedKey;
};
