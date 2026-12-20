import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { API } from '../src/api/endpoints.ts';
import { playlistQueryKeys } from '../src/features/playlist/queries/playlist.query-keys.ts';
import {
	PlaylistDetailSchema,
	PlaylistSchema,
	PublicChannelPlaylistListSchema,
	PublicChannelPlaylistSchema,
} from '../src/features/playlist/types/playlist.schemas.ts';
import { playlistCreateFormSchema } from '../src/features/playlist/validation/playlist.schema.ts';
import {
	filterPlaylistsByVisibility,
	getPlaylistVisibilityCounts,
} from '../src/features/playlist/utils/playlist-visibility.utils.ts';

test('API.playlist.channel targets guest-safe channel playlists endpoint', () => {
	assert.equal(API.playlist.channel('user-123'), '/playlist/channel/user-123');
	assert.equal(API.playlist.list('user-123'), '/playlist/user/user-123');
});

test('playlistQueryKeys separates channel cache keys from owner library list keys', () => {
	assert.deepEqual(playlistQueryKeys.channels(), ['playlists', 'channel']);
	assert.deepEqual(playlistQueryKeys.channel('u1'), [
		'playlists',
		'channel',
		'u1',
		'public',
	]);
	assert.deepEqual(playlistQueryKeys.channel('u1', 'owner'), [
		'playlists',
		'channel',
		'u1',
		'owner',
	]);
	assert.deepEqual(playlistQueryKeys.list('u1'), ['playlists', 'list', 'u1']);
});

test('PublicChannelPlaylistSchema validates minimal guest-safe fields and PlaylistSchema defaults visibility to private', () => {
	const parsedPublic = PublicChannelPlaylistListSchema.parse([
		{
			_id: 'pl-1',
			name: 'Public Mix',
			description: 'Curated videos',
			thumbnailKey: null,
			thumbnailUrl: null,
			videoCount: 0,
			updatedAt: '2026-12-01T00:00:00.000Z',
		},
		{
			_id: 'pl-2',
			name: 'Featured',
			description: 'Top picks',
			thumbnailKey: 'videos/thumbnails/thumb.jpg',
			thumbnailUrl: 'https://cdn.example.com/videos/thumbnails/thumb.jpg',
			videoCount: 4,
			updatedAt: '2026-12-02T00:00:00.000Z',
		},
	]);

	assert.equal(parsedPublic.length, 2);
	assert.equal(parsedPublic[0].thumbnailUrl, null);
	assert.equal(parsedPublic[1].videoCount, 4);

	const ownerChannelItem = PublicChannelPlaylistSchema.parse({
		_id: 'pl-owner-private',
		name: 'Watch Later',
		description: 'Saved videos',
		thumbnailKey: null,
		thumbnailUrl: null,
		videoCount: 2,
		updatedAt: '2026-12-03T00:00:00.000Z',
		visibility: 'private',
		isSystem: true,
	});
	assert.equal(ownerChannelItem.visibility, 'private');
	assert.equal(ownerChannelItem.isSystem, true);

	assert.throws(() =>
		PublicChannelPlaylistSchema.parse({
			_id: 'pl-1',
			name: 'Missing count',
			description: 'Desc',
			thumbnail: null,
			updatedAt: '2026-12-01T00:00:00.000Z',
		}),
	);

	const defaultPlaylist = PlaylistSchema.parse({
		_id: 'pl-3',
		name: 'Legacy',
		description: 'Old',
	});
	assert.equal(defaultPlaylist.visibility, 'private');

	const explicitPublic = PlaylistSchema.parse({
		_id: 'pl-4',
		name: 'Open',
		description: 'Public',
		visibility: 'public',
	});
	assert.equal(explicitPublic.visibility, 'public');
});

test('playlist mutations invalidate channel query keys alongside list keys', () => {
	const hookFiles = [
		'../src/features/playlist/hooks/useCreatePlaylist.ts',
		'../src/features/playlist/hooks/useDeletePlaylist.ts',
		'../src/features/playlist/hooks/useAddVideoToPlaylist.ts',
		'../src/features/playlist/hooks/useRemoveVideoFromPlaylist.ts',
		'../src/features/playlist/hooks/useReorderPlaylistVideos.ts',
		'../src/features/playlist/hooks/useToggleVideoInPlaylist.ts',
	];

	for (const file of hookFiles) {
		const source = readFileSync(new URL(file, import.meta.url), 'utf8');
		assert.match(
			source,
			/playlistQueryKeys\.(channels\(\)|all)/,
			`Expected ${file} to invalidate channel playlists`,
		);
	}
});

test('ChannelPage uses guest-safe useChannelPlaylists with Retry and owner-aware empty states', () => {
	const channelPageSource = readFileSync(
		new URL('../src/pages/ChannelPage.tsx', import.meta.url),
		'utf8',
	);

	assert.match(channelPageSource, /useChannelPlaylists\(userId, isOwnChannel\)/);
	assert.equal(channelPageSource.includes('usePlaylists('), false);
	assert.match(channelPageSource, /isOwnChannel=\{user\?\._id === profile\._id\}/);
	assert.match(
		channelPageSource,
		/visibility=\{isOwnChannel \? playlist\.visibility : undefined\}/,
	);
	assert.match(
		channelPageSource,
		/isSystem=\{isOwnChannel \? playlist\.isSystem : undefined\}/,
	);
	assert.match(channelPageSource, /refetch\(\)/);
	assert.match(channelPageSource, /Retry/);
	assert.match(channelPageSource, /ROUTES\.PLAYLISTS/);
	assert.match(channelPageSource, /Manage playlists/);
	assert.match(channelPageSource, /totalVideos=\{playlist\.videoCount\}/);
	assert.match(channelPageSource, /thumbnailUrl=\{playlist\.thumbnailUrl\}/);
	assert.equal(channelPageSource.includes('Sign in to view playlists'), false);
});

test('PlaylistDetailSchema and playlistCreateFormSchema enforce visibility contract', () => {
	const detailDefault = PlaylistDetailSchema.parse({
		_id: 'pl-10',
		name: 'Watch Later',
		description: 'Saved',
		videos: [],
	});
	assert.equal(detailDefault.visibility, 'private');

	const detailPublic = PlaylistDetailSchema.parse({
		_id: 'pl-11',
		name: 'Tutorials',
		description: 'Public list',
		visibility: 'public',
		videos: [],
	});
	assert.equal(detailPublic.visibility, 'public');

	const validCreate = playlistCreateFormSchema.parse({
		name: 'React Deep Dive',
		description: 'Curated talks',
		visibility: 'public',
	});
	assert.equal(validCreate.visibility, 'public');

	const ownerChannelItem = PublicChannelPlaylistSchema.parse({
		_id: 'pl-owner-private',
		name: 'Watch Later',
		description: 'Saved videos',
		thumbnail: null,
		videoCount: 2,
		updatedAt: '2026-12-03T00:00:00.000Z',
		visibility: 'private',
		isSystem: true,
	});
	assert.equal(ownerChannelItem.visibility, 'private');
	assert.equal(ownerChannelItem.isSystem, true);

	assert.throws(() =>
		playlistCreateFormSchema.parse({
			name: 'Invalid Vis',
			description: 'Desc',
			visibility: 'unlisted',
		}),
	);
});

test('visibility filter helpers compute counts and filter all, public, and private playlists', () => {
	const playlists = [
		PlaylistSchema.parse({
			_id: 'wl',
			name: 'Watch Later',
			description: 'Saved',
			isSystem: true,
			systemType: 'watch_later',
			visibility: 'private',
		}),
		PlaylistSchema.parse({
			_id: 'pub-1',
			name: 'Public Picks',
			description: 'Open',
			visibility: 'public',
		}),
		PlaylistSchema.parse({
			_id: 'priv-1',
			name: 'Private Notes',
			description: 'Hidden',
		}),
	];

	assert.deepEqual(getPlaylistVisibilityCounts(playlists), {
		all: 3,
		public: 1,
		private: 2,
	});

	assert.deepEqual(
		filterPlaylistsByVisibility(playlists, 'all').map((p) => p._id),
		['wl', 'pub-1', 'priv-1'],
	);
	assert.deepEqual(
		filterPlaylistsByVisibility(playlists, 'public').map((p) => p._id),
		['pub-1'],
	);
	assert.deepEqual(
		filterPlaylistsByVisibility(playlists, 'private').map((p) => p._id),
		['wl', 'priv-1'],
	);
});

test('playlist creation dialog, cards, detail page, modal, and PlaylistsPage wire visibility UI', () => {
	const selectorSource = readFileSync(
		new URL(
			'../src/features/playlist/components/PlaylistVisibilitySelector.tsx',
			import.meta.url,
		),
		'utf8',
	);
	assert.match(selectorSource, /Private/);
	assert.match(selectorSource, /Public/);

	const createDialogSource = readFileSync(
		new URL(
			'../src/features/playlist/components/PlaylistCreateDialog.tsx',
			import.meta.url,
		),
		'utf8',
	);
	assert.match(createDialogSource, /playlistCreateFormSchema/);
	assert.match(createDialogSource, /visibility:\s*'private'/);
	assert.match(createDialogSource, /PlaylistVisibilitySelector/);

	const playlistCardSource = readFileSync(
		new URL(
			'../src/features/playlist/components/PlaylistCard.tsx',
			import.meta.url,
		),
		'utf8',
	);
	assert.match(playlistCardSource, /PlaylistVisibilityBadge/);

	const playlistsPageSource = readFileSync(
		new URL('../src/pages/PlaylistsPage.tsx', import.meta.url),
		'utf8',
	);
	assert.match(playlistsPageSource, /filterPlaylistsByVisibility/);
	assert.match(playlistsPageSource, /visibility=\{playlist\.visibility\}/);
	assert.match(playlistsPageSource, /Show all playlists/);

	const detailPageSource = readFileSync(
		new URL('../src/pages/PlaylistDetailPage.tsx', import.meta.url),
		'utf8',
	);
	assert.match(detailPageSource, /PlaylistVisibilityBadge/);
	assert.match(detailPageSource, /PlaylistVisibilitySelector/);
	assert.match(detailPageSource, /draftVisibility/);
	assert.match(detailPageSource, /visibility:\s*draftVisibility/);

	const saveModalSource = readFileSync(
		new URL(
			'../src/features/playlist/components/SaveToPlaylistModal.tsx',
			import.meta.url,
		),
		'utf8',
	);
	assert.match(saveModalSource, /PlaylistVisibilityBadge/);
});
