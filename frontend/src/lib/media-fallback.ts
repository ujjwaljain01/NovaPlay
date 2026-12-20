export const DEFAULT_AVATAR_URL = new URL(
	'../assets/default-avatar.svg',
	import.meta.url,
).href;

export const DEFAULT_COVER_URL = new URL(
	'../assets/default-cover.svg',
	import.meta.url,
).href;

export const DEFAULT_THUMBNAIL_URL =
	'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800&auto=format&fit=crop&q=60';

function hasCustomMedia(value?: string | null): value is string {
	return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Returns the custom avatar URL when present, otherwise the local fallback avatar asset.
 */
export function getAvatarSrc(avatar?: string | null): string {
	return hasCustomMedia(avatar) ? avatar.trim() : DEFAULT_AVATAR_URL;
}

/**
 * Returns the custom cover image URL when present, otherwise the local fallback cover banner.
 */
export function getCoverImageSrc(coverImage?: string | null): string {
	return hasCustomMedia(coverImage)
		? coverImage.trim()
		: DEFAULT_COVER_URL;
}

/**
 * Returns the custom thumbnail URL when present, otherwise the centralized default thumbnail placeholder.
 */
export function getThumbnailSrc(thumbnailUrl?: string | null): string {
	return hasCustomMedia(thumbnailUrl)
		? thumbnailUrl.trim()
		: DEFAULT_THUMBNAIL_URL;
}

/**
 * Returns true only when the user has uploaded both a custom avatar and custom cover image.
 */
export function isProfileMediaComplete(
	user?: { avatar?: string | null; coverImage?: string | null } | null,
): boolean {
	return Boolean(
		hasCustomMedia(user?.avatar) && hasCustomMedia(user?.coverImage),
	);
}

/**
 * Determines whether the in-memory AppLayout profile completion banner should render.
 */
export function shouldShowProfileCompletionBanner({
	isAuthenticated,
	user,
	dismissed,
}: {
	isAuthenticated: boolean;
	user?: { avatar?: string | null; coverImage?: string | null } | null;
	dismissed: boolean;
}): boolean {
	return Boolean(
		isAuthenticated && user && !isProfileMediaComplete(user) && !dismissed,
	);
}

const MAX_PROFILE_IMAGE_SIZE = 5 * 1024 * 1024;
const ACCEPTED_PROFILE_IMAGE_TYPES = new Set([
	'image/jpeg',
	'image/jpg',
	'image/png',
	'image/webp',
]);

/**
 * Validates selected profile image type and size before initiating R2 upload.
 */
export function validateProfileImageFile(
	file: Pick<File, 'type' | 'size'>,
): string | null {
	if (!ACCEPTED_PROFILE_IMAGE_TYPES.has(file.type)) {
		return 'Only JPG, PNG, and WebP images are allowed.';
	}
	if (file.size > MAX_PROFILE_IMAGE_SIZE) {
		return 'Image size must be less than 5MB.';
	}
	return null;
}
