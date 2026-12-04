import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createUndoDeleteRegistry } from '../src/lib/undo-delete-registry.ts';

function createFakeTimers() {
	let nextId = 1;
	const tasks = new Map();

	return {
		setTimeout(fn, ms) {
			const id = nextId++;
			tasks.set(id, { fn, ms });
			return id;
		},
		clearTimeout(id) {
			tasks.delete(id);
		},
		runNext() {
			const first = tasks.entries().next();
			if (first.done) return false;
			const [id, task] = first.value;
			tasks.delete(id);
			task.fn();
			return true;
		},
		pendingTimersCount() {
			return tasks.size;
		},
	};
}

test('undoDeleteRegistry cancels timer and restores snapshot when Undo is triggered before commit', () => {
	const timers = createFakeTimers();
	const registry = createUndoDeleteRegistry(timers);

	let items = ['a', 'b', 'c'];
	let commitCalled = 0;
	let undoCallbackInvoked = 0;
	let capturedUndo;

	const scheduled = registry.schedule({
		key: 'playlist:pl_1',
		delayMs: 5000,
		applyOptimistic: () => {
			items = ['a', 'c'];
		},
		restore: () => {
			items = ['a', 'b', 'c'];
		},
		commit: async () => {
			commitCalled += 1;
		},
		showToast: ({ onUndo }) => {
			capturedUndo = onUndo;
			return 'toast-1';
		},
		onUndo: () => {
			undoCallbackInvoked += 1;
		},
	});

	assert.equal(scheduled, true);
	assert.deepEqual(items, ['a', 'c']);
	assert.equal(registry.getPendingCount(), 1);
	assert.equal(timers.pendingTimersCount(), 1);

	// Duplicate delete for same key is ignored while pending
	const duplicate = registry.schedule({
		key: 'playlist:pl_1',
		applyOptimistic: () => {},
		restore: () => {},
		commit: async () => {},
		showToast: () => 'toast-2',
	});
	assert.equal(duplicate, false);

	capturedUndo();
	assert.deepEqual(items, ['a', 'b', 'c']);
	assert.equal(commitCalled, 0);
	assert.equal(undoCallbackInvoked, 1);
	assert.equal(registry.getPendingCount(), 0);
	assert.equal(timers.pendingTimersCount(), 0);
});

test('undoDeleteRegistry commits after delay and rolls back snapshot if commit fails', async () => {
	const timers = createFakeTimers();
	const registry = createUndoDeleteRegistry(timers);

	let items = ['c1', 'c2'];
	let invalidated = 0;
	let commitError = null;

	registry.schedule({
		key: 'comment:c1',
		delayMs: 5000,
		applyOptimistic: () => {
			items = ['c2'];
		},
		restore: () => {
			items = ['c1', 'c2'];
		},
		commit: async () => {
			throw new Error('Server error');
		},
		invalidate: () => {
			invalidated += 1;
		},
		onCommitError: (err) => {
			commitError = err;
		},
		showToast: () => 'toast-3',
	});

	assert.deepEqual(items, ['c2']);
	timers.runNext();
	await new Promise((resolve) => setTimeout(resolve, 0));

	assert.deepEqual(items, ['c1', 'c2']);
	assert.equal(invalidated, 1);
	assert.equal(commitError?.message, 'Server error');
});

test('undoDeleteRegistry flushes pending deletes on pagehide unload', () => {
	const timers = createFakeTimers();
	const registry = createUndoDeleteRegistry(timers);

	const flushed = [];
	registry.schedule({
		key: 'tweet:t1',
		applyOptimistic: () => {},
		restore: () => {},
		commit: async () => {},
		flushOnUnload: () => flushed.push('tweet:t1'),
		showToast: () => 'toast-4',
	});

	const count = registry.flushAllOnUnload();
	assert.equal(count, 1);
	assert.deepEqual(flushed, ['tweet:t1']);
	assert.equal(registry.getPendingCount(), 0);
	assert.equal(timers.pendingTimersCount(), 0);
});

test('reversible delete hooks wire useUndoableDelete while Studio video delete stays confirmation-gated', () => {
	const deleteCommentSrc = readFileSync(
		new URL('../src/features/comments/hooks/useDeleteComment.ts', import.meta.url),
		'utf8',
	);
	const removePlaylistVideoSrc = readFileSync(
		new URL('../src/features/playlist/hooks/useRemoveVideoFromPlaylist.ts', import.meta.url),
		'utf8',
	);
	const deletePlaylistSrc = readFileSync(
		new URL('../src/features/playlist/hooks/useDeletePlaylist.ts', import.meta.url),
		'utf8',
	);
	const deleteTweetSrc = readFileSync(
		new URL('../src/features/tweets/hooks/useDeleteTweet.ts', import.meta.url),
		'utf8',
	);
	const deleteStudioVideoSrc = readFileSync(
		new URL('../src/features/studio/hooks/useDeleteStudioVideo.ts', import.meta.url),
		'utf8',
	);

	assert.match(deleteCommentSrc, /useUndoableDelete/);
	assert.match(removePlaylistVideoSrc, /useUndoableDelete/);
	assert.match(deletePlaylistSrc, /useUndoableDelete/);
	assert.match(deleteTweetSrc, /useUndoableDelete/);
	assert.doesNotMatch(deleteStudioVideoSrc, /useUndoableDelete/);
	assert.match(deleteStudioVideoSrc, /assertOnlineForMutation/);
});
