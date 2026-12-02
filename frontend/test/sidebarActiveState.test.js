import test from 'node:test';
import assert from 'node:assert/strict';
import { isSidebarItemActive } from '../src/components/navigation/sidebar/sidebar-active.ts';
import { ROUTES } from '../src/routes/route-paths.ts';

const PLAYLIST_EXCLUDE_PATHS = [ROUTES.WATCH_LATER, ROUTES.WATCH_LATER_ALIAS];

test('playlists item is active on playlists index and playlist detail pages', () => {
	assert.equal(
		isSidebarItemActive('/playlists', ROUTES.PLAYLISTS, {
			excludePaths: PLAYLIST_EXCLUDE_PATHS,
		}),
		true,
	);
	assert.equal(
		isSidebarItemActive('/playlists/65abc123', ROUTES.PLAYLISTS, {
			excludePaths: PLAYLIST_EXCLUDE_PATHS,
		}),
		true,
	);
});

test('playlists item is NOT active on watch later page while watch later item is active', () => {
	assert.equal(
		isSidebarItemActive('/playlists/watch-later', ROUTES.PLAYLISTS, {
			excludePaths: PLAYLIST_EXCLUDE_PATHS,
		}),
		false,
	);
	assert.equal(
		isSidebarItemActive('/playlists/watch-later/', ROUTES.PLAYLISTS, {
			excludePaths: PLAYLIST_EXCLUDE_PATHS,
		}),
		false,
	);
	assert.equal(
		isSidebarItemActive('/playlists/watch-later', ROUTES.WATCH_LATER),
		true,
	);
});

test('home item uses exact matching with end=true', () => {
	assert.equal(isSidebarItemActive('/', '/', { end: true }), true);
	assert.equal(isSidebarItemActive('/videos', '/', { end: true }), false);
});
