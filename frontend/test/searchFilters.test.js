import test from 'node:test';
import assert from 'node:assert/strict';
import {
	buildUpdatedSearchParams,
	getSearchDateLabel,
	normalizeSearchDate,
	SEARCH_DATE_OPTIONS,
} from '../src/features/search/utils/search-filters.utils.ts';

test('SEARCH_DATE_OPTIONS exposes all five upload-date options in order', () => {
	assert.deepEqual(
		SEARCH_DATE_OPTIONS.map((option) => option.value),
		['anytime', 'today', 'week', 'month', 'year'],
	);
	assert.deepEqual(
		SEARCH_DATE_OPTIONS.map((option) => option.label),
		['Anytime', 'Today', 'This week', 'This month', 'This year'],
	);
});

test('normalizeSearchDate and getSearchDateLabel resolve valid and fallback values', () => {
	assert.equal(normalizeSearchDate(null), 'anytime');
	assert.equal(normalizeSearchDate('invalid'), 'anytime');
	assert.equal(normalizeSearchDate('week'), 'week');
	assert.equal(getSearchDateLabel('week'), 'This week');
	assert.equal(getSearchDateLabel('month'), 'This month');
	assert.equal(getSearchDateLabel(undefined), 'Anytime');
});

test('buildUpdatedSearchParams updates date or type, preserves q, and resets page', () => {
	const current = new URLSearchParams('q=react&type=video&page=3');
	const next = buildUpdatedSearchParams(current, 'date', 'week');

	assert.equal(next.get('q'), 'react');
	assert.equal(next.get('type'), 'video');
	assert.equal(next.get('date'), 'week');
	assert.equal(next.get('page'), null);
});
