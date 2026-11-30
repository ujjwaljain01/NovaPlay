import test from 'node:test';
import assert from 'node:assert/strict';
import { isWatchRoutePath } from '../src/hooks/watch-route.ts';

test('isWatchRoutePath matches video watch and tweet watch routes only', () => {
	assert.equal(isWatchRoutePath('/watch/65abc123'), true);
	assert.equal(isWatchRoutePath('/watch/65abc123/'), true);
	assert.equal(isWatchRoutePath('/tweets/65abc123'), true);
	assert.equal(isWatchRoutePath('/tweets/65abc123/'), true);

	assert.equal(isWatchRoutePath('/'), false);
	assert.equal(isWatchRoutePath('/videos'), false);
	assert.equal(isWatchRoutePath('/tweets'), false);
	assert.equal(isWatchRoutePath('/channel/alex'), false);
	assert.equal(isWatchRoutePath('/playlists/watch-later'), false);
	assert.equal(isWatchRoutePath('/settings'), false);
});
