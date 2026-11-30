import test from 'node:test';
import assert from 'node:assert/strict';
import {
	clearPersistedAuthStorage,
	performSignOutCleanup,
} from '../src/features/auth/auth-session-cleanup.ts';

function createMemoryStorage(initial = {}) {
	const store = new Map(Object.entries(initial));
	return {
		get length() {
			return store.size;
		},
		key(index) {
			return Array.from(store.keys())[index] ?? null;
		},
		getItem(key) {
			return store.get(key) ?? null;
		},
		removeItem(key) {
			store.delete(key);
		},
		clear() {
			store.clear();
		},
	};
}

test('clearPersistedAuthStorage removes auth keys while keeping UI preferences', () => {
	const local = createMemoryStorage({
		'novaplay-auth-token': 'abc',
		'user-session-cache': '123',
		'NovaPlay-theme': 'dark',
		'novaplay-sidebar': '{"collapsed":false}',
		'novaplay-playback-settings': '{"autoplay":true}',
	});
	const session = createMemoryStorage({
		oauthPending: 'true',
		tempTabState: '1',
	});

	clearPersistedAuthStorage(local, session);

	assert.equal(local.getItem('novaplay-auth-token'), null);
	assert.equal(local.getItem('user-session-cache'), null);
	assert.equal(local.getItem('NovaPlay-theme'), 'dark');
	assert.equal(local.getItem('novaplay-sidebar'), '{"collapsed":false}');
	assert.equal(
		local.getItem('novaplay-playback-settings'),
		'{"autoplay":true}',
	);
	assert.equal(session.length, 0);
});

test('performSignOutCleanup resets authStore, clears queryClient, and wipes persisted auth storage', async () => {
	let storeCleared = false;
	let cancelled = false;
	let cacheCleared = false;
	const local = createMemoryStorage({ authUser: '{"_id":"u1"}' });
	const session = createMemoryStorage({ token: 'xyz' });

	await performSignOutCleanup({
		clearAuthStore: () => {
			storeCleared = true;
		},
		queryClient: {
			cancelQueries: async () => {
				cancelled = true;
			},
			clear: () => {
				cacheCleared = true;
			},
		},
		localStorageRef: local,
		sessionStorageRef: session,
	});

	assert.equal(storeCleared, true);
	assert.equal(cancelled, true);
	assert.equal(cacheCleared, true);
	assert.equal(local.getItem('authUser'), null);
	assert.equal(session.length, 0);
});
