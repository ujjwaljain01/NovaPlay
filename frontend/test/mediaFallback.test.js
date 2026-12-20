import test from 'node:test';
import assert from 'node:assert/strict';
import {
	DEFAULT_AVATAR_URL,
	DEFAULT_COVER_URL,
	DEFAULT_THUMBNAIL_URL,
	getAvatarSrc,
	getCoverImageSrc,
	getThumbnailSrc,
	isProfileMediaComplete,
	shouldShowProfileCompletionBanner,
	validateProfileImageFile,
} from '../src/lib/media-fallback.ts';

test('getAvatarSrc returns custom URL when non-empty and fallback otherwise', () => {
	assert.equal(
		getAvatarSrc(' https://cdn.example.com/avatar.png '),
		'https://cdn.example.com/avatar.png',
	);
	assert.equal(getAvatarSrc(''), DEFAULT_AVATAR_URL);
	assert.equal(getAvatarSrc('   '), DEFAULT_AVATAR_URL);
	assert.equal(getAvatarSrc(null), DEFAULT_AVATAR_URL);
	assert.equal(getAvatarSrc(undefined), DEFAULT_AVATAR_URL);
});

test('getCoverImageSrc returns custom URL when non-empty and fallback otherwise', () => {
	assert.equal(
		getCoverImageSrc('https://cdn.example.com/cover.jpg'),
		'https://cdn.example.com/cover.jpg',
	);
	assert.equal(getCoverImageSrc(''), DEFAULT_COVER_URL);
	assert.equal(getCoverImageSrc('   '), DEFAULT_COVER_URL);
	assert.equal(getCoverImageSrc(null), DEFAULT_COVER_URL);
	assert.equal(getCoverImageSrc(undefined), DEFAULT_COVER_URL);
});

test('getThumbnailSrc returns custom URL when non-empty and centralized placeholder otherwise', () => {
	assert.equal(
		getThumbnailSrc(' https://cdn.example.com/videos/thumbnails/t.jpg '),
		'https://cdn.example.com/videos/thumbnails/t.jpg',
	);
	assert.equal(getThumbnailSrc(''), DEFAULT_THUMBNAIL_URL);
	assert.equal(getThumbnailSrc('   '), DEFAULT_THUMBNAIL_URL);
	assert.equal(getThumbnailSrc(null), DEFAULT_THUMBNAIL_URL);
	assert.equal(getThumbnailSrc(undefined), DEFAULT_THUMBNAIL_URL);
});

test('isProfileMediaComplete requires both non-empty custom avatar and coverImage', () => {
	assert.equal(isProfileMediaComplete(null), false);
	assert.equal(isProfileMediaComplete(undefined), false);
	assert.equal(isProfileMediaComplete({ avatar: '', coverImage: '' }), false);
	assert.equal(
		isProfileMediaComplete({ avatar: 'https://cdn.example.com/a.png', coverImage: '' }),
		false,
	);
	assert.equal(
		isProfileMediaComplete({ avatar: '', coverImage: 'https://cdn.example.com/c.png' }),
		false,
	);
	assert.equal(
		isProfileMediaComplete({ avatar: '   ', coverImage: 'https://cdn.example.com/c.png' }),
		false,
	);
	assert.equal(
		isProfileMediaComplete({
			avatar: 'https://cdn.example.com/a.png',
			coverImage: 'https://cdn.example.com/c.png',
		}),
		true,
	);
});

test('shouldShowProfileCompletionBanner respects auth, completion, and in-memory dismissal', () => {
	const incompleteUser = { avatar: '', coverImage: '' };
	const completeUser = {
		avatar: 'https://cdn.example.com/a.png',
		coverImage: 'https://cdn.example.com/c.png',
	};

	assert.equal(
		shouldShowProfileCompletionBanner({
			isAuthenticated: false,
			user: null,
			dismissed: false,
		}),
		false,
	);
	assert.equal(
		shouldShowProfileCompletionBanner({
			isAuthenticated: true,
			user: incompleteUser,
			dismissed: false,
		}),
		true,
	);
	assert.equal(
		shouldShowProfileCompletionBanner({
			isAuthenticated: true,
			user: incompleteUser,
			dismissed: true,
		}),
		false,
	);
	assert.equal(
		shouldShowProfileCompletionBanner({
			isAuthenticated: true,
			user: completeUser,
			dismissed: false,
		}),
		false,
	);
});

test('validateProfileImageFile enforces allowed MIME types and 5MB size limit', () => {
	assert.equal(
		validateProfileImageFile({ type: 'image/png', size: 1024 }),
		null,
	);
	assert.equal(
		validateProfileImageFile({ type: 'image/webp', size: 5 * 1024 * 1024 }),
		null,
	);
	assert.match(
		validateProfileImageFile({ type: 'image/gif', size: 1024 }) ?? '',
		/Only JPG, PNG, and WebP/,
	);
	assert.match(
		validateProfileImageFile({
			type: 'image/jpeg',
			size: 5 * 1024 * 1024 + 1,
		}) ?? '',
		/less than 5MB/,
	);
});
