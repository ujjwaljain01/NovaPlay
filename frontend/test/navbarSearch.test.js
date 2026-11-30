import test from 'node:test';
import assert from 'node:assert/strict';
import {
	buildSearchRoute,
	getSyncedSearchInputValue,
	normalizeSearchQuery,
} from '../src/components/navigation/navbar/navbar-search.utils.ts';

test('normalizeSearchQuery trims surrounding whitespace', () => {
	assert.equal(normalizeSearchQuery('  react hooks  '), 'react hooks');
	assert.equal(normalizeSearchQuery('   \t\n  '), '');
});

test('buildSearchRoute encodes non-empty trimmed queries and blocks empty/whitespace submissions', () => {
	assert.equal(buildSearchRoute(''), null);
	assert.equal(buildSearchRoute('    '), null);
	assert.equal(buildSearchRoute(' \n\t '), null);
	assert.equal(buildSearchRoute('  novaplay  '), '/search?q=novaplay');
	assert.equal(
		buildSearchRoute('react hooks & ts'),
		'/search?q=react%20hooks%20%26%20ts',
	);
	assert.equal(buildSearchRoute('#indie'), '/search?q=%23indie');
});

test('getSyncedSearchInputValue pre-fills and updates from URL ?q= on /search', () => {
	assert.equal(
		getSyncedSearchInputValue('/search', 'typescript'),
		'typescript',
	);
	assert.equal(getSyncedSearchInputValue('/search', ''), '');
	assert.equal(getSyncedSearchInputValue('/search', null), '');
	assert.equal(getSyncedSearchInputValue('/', 'ignored'), null);
	assert.equal(getSyncedSearchInputValue('/watch/123', 'ignored'), null);
});
