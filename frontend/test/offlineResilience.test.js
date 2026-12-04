import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
	assertOnline,
	createNetworkStatusController,
	getNavigatorOnlineStatus,
	isOfflineMutationError,
	OfflineMutationError,
} from '../src/lib/network-status.ts';

function createMockEventTarget() {
	const handlers = {
		online: new Set(),
		offline: new Set(),
	};

	return {
		addEventListener(type, listener) {
			handlers[type].add(listener);
		},
		removeEventListener(type, listener) {
			handlers[type].delete(listener);
		},
		dispatch(type) {
			for (const listener of handlers[type]) {
				listener();
			}
		},
	};
}

test('getNavigatorOnlineStatus defaults to true when navigator.onLine is unavailable', () => {
	assert.equal(getNavigatorOnlineStatus(undefined), true);
	assert.equal(getNavigatorOnlineStatus({ onLine: false }), false);
	assert.equal(getNavigatorOnlineStatus({ onLine: true }), true);
});

test('createNetworkStatusController tracks offline and online transitions without firing reconnect on initial online mount', () => {
	const target = createMockEventTarget();
	const statusChanges = [];
	let reconnectCount = 0;

	const controller = createNetworkStatusController({
		getOnline: () => true,
		eventTarget: target,
		onStatusChange: (isOnline) => statusChanges.push(isOnline),
		onReconnect: () => {
			reconnectCount += 1;
		},
	});

	controller.start();
	assert.equal(controller.getSnapshot().isOnline, true);
	assert.equal(reconnectCount, 0);
	assert.deepEqual(statusChanges, [true]);

	target.dispatch('offline');
	assert.equal(controller.getSnapshot().isOnline, false);
	assert.equal(controller.getSnapshot().wasOffline, true);
	assert.equal(reconnectCount, 0);

	target.dispatch('online');
	assert.equal(controller.getSnapshot().isOnline, true);
	assert.equal(reconnectCount, 1);

	controller.stop();
});

test('assertOnline throws OfflineMutationError when offline and succeeds when online', () => {
	assert.doesNotThrow(() => assertOnline(true));
	assert.throws(
		() => assertOnline(false),
		(error) =>
			error instanceof OfflineMutationError && isOfflineMutationError(error),
	);
});

test('QueryProvider configures networkMode always for mutations and AppLayout mounts OfflineBanner', () => {
	const queryProviderSrc = readFileSync(
		new URL('../src/providers/QueryProvider.tsx', import.meta.url),
		'utf8',
	);
	const appLayoutSrc = readFileSync(
		new URL('../src/layouts/AppLayout.tsx', import.meta.url),
		'utf8',
	);

	assert.match(queryProviderSrc, /networkMode:\s*['"]always['"]/);
	assert.match(queryProviderSrc, /registerReconnectHandler/);
	assert.match(appLayoutSrc, /OfflineBanner/);
});
