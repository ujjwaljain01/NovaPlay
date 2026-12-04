import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
	buildDraftStorageKey,
	DEFAULT_DRAFT_TTL_MS,
	readPersistedDraft,
	removePersistedDraft,
	writePersistedDraft,
} from '../src/lib/draft-storage.ts';

function createMemoryStorage() {
	const store = new Map();
	return {
		getItem: (key) => (store.has(key) ? store.get(key) : null),
		setItem: (key, value) => store.set(key, String(value)),
		removeItem: (key) => store.delete(key),
		rawStore: store,
	};
}

test('buildDraftStorageKey generates deterministic user- and entity-scoped keys', () => {
	assert.equal(
		buildDraftStorageKey({
			flow: 'video-upload',
			entityId: 'new',
			userId: 'u_123',
		}),
		'novaplay:draft:v1:video-upload:new:u_123',
	);
	assert.equal(
		buildDraftStorageKey({
			flow: 'comment-create',
			entityId: 'vid:1',
		}),
		'novaplay:draft:v1:comment-create:vid_1:anon',
	);
});

test('persisted draft read/write handles valid data, TTL expiry, and corrupted JSON safely', () => {
	const storage = createMemoryStorage();
	const key = buildDraftStorageKey({
		flow: 'tweet-create',
		entityId: 'page',
		userId: 'u_1',
	});

	let currentNow = 100_000;
	const ok = writePersistedDraft({
		storage,
		key,
		data: { content: 'Hello NovaPlay' },
		now: () => currentNow,
		ttlMs: 5_000,
	});
	assert.equal(ok, true);

	const restored = readPersistedDraft({
		storage,
		key,
		now: () => currentNow + 1_000,
	});
	assert.deepEqual(restored, { content: 'Hello NovaPlay' });

	// Expired draft is purged automatically
	const expired = readPersistedDraft({
		storage,
		key,
		now: () => currentNow + 6_000,
	});
	assert.equal(expired, null);
	assert.equal(storage.getItem(key), null);

	// Corrupted JSON is purged safely without throwing
	storage.setItem(key, '{bad json');
	assert.equal(
		readPersistedDraft({
			storage,
			key,
			now: () => currentNow,
		}),
		null,
	);
	assert.equal(storage.getItem(key), null);

	// Explicit removal clears storage
	writePersistedDraft({
		storage,
		key,
		data: { content: 'Temporary' },
		now: () => currentNow,
		ttlMs: DEFAULT_DRAFT_TTL_MS,
	});
	removePersistedDraft({ storage, key });
	assert.equal(storage.getItem(key), null);
});

test('all target creator and composer forms wire usePersistedDraft and DraftStatusBanner', () => {
	const files = [
		'../src/features/comments/components/CommentInput.tsx',
		'../src/features/comments/components/CommentItem.tsx',
		'../src/features/tweets/components/TweetComposer.tsx',
		'../src/features/tweets/components/TweetCreateSection.tsx',
		'../src/features/studio/components/StudioTweetsManager.tsx',
		'../src/features/videos/components/upload/VideoUploadSection.tsx',
		'../src/features/studio/components/StudioVideoEditForm.tsx',
	];

	for (const relPath of files) {
		const src = readFileSync(new URL(relPath, import.meta.url), 'utf8');
		assert.match(src, /usePersistedDraft/, `${relPath} should use usePersistedDraft`);
		assert.match(src, /DraftStatusBanner/, `${relPath} should render DraftStatusBanner`);
		assert.match(src, /clearDraft/, `${relPath} should clear draft on submit`);
	}
});
