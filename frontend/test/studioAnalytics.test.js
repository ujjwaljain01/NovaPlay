import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { API } from '../src/api/endpoints.ts';
import { studioQueryKeys } from '../src/features/studio/queries/studio.query-keys.ts';
import {
	AnalyticsGranularitySchema,
	AnalyticsPointSchema,
	AnalyticsRangeSchema,
	StudioAnalyticsSchema,
} from '../src/features/studio/types/studio.schemas.ts';
import {
	buildAnalyticsSummaryText,
	formatAnalyticsBucketDate,
	hasStudioAnalyticsActivity,
	parseUtcCalendarDate,
} from '../src/features/studio/utils/studio-analytics.utils.ts';

test('API.dashboard.analytics and studioQueryKeys.analytics expose typed analytics keys', () => {
	assert.equal(API.dashboard.analytics, '/dashboard/analytics');
	assert.deepEqual(studioQueryKeys.analytics('7d', 'day'), [
		'studio',
		'analytics',
		'7d',
		'day',
	]);
	assert.deepEqual(studioQueryKeys.analytics('90d', 'week'), [
		'studio',
		'analytics',
		'90d',
		'week',
	]);
});

test('StudioAnalyticsSchema parses zero-filled empty history and rejects invalid payloads', () => {
	assert.equal(AnalyticsRangeSchema.parse('7d'), '7d');
	assert.equal(AnalyticsGranularitySchema.parse('week'), 'week');
	assert.throws(() => AnalyticsRangeSchema.parse('14d'));
	assert.throws(() => AnalyticsGranularitySchema.parse('month'));
	assert.throws(() =>
		AnalyticsPointSchema.parse({
			date: '2026-12-04T00:00:00.000Z',
			views: -1,
			subscribers: 0,
			likes: 0,
			comments: 0,
		}),
	);

	const zeroHistory = StudioAnalyticsSchema.parse({
		range: '30d',
		granularity: 'day',
		startDate: '2026-11-05T00:00:00.000Z',
		endDate: '2026-12-04T00:00:00.000Z',
		totals: { views: 0, subscribers: 0, likes: 0, comments: 0 },
		series: [
			{
				date: '2026-11-05T00:00:00.000Z',
				views: 0,
				subscribers: 0,
				likes: 0,
				comments: 0,
			},
			{
				date: '2026-12-04T00:00:00.000Z',
				views: 0,
				subscribers: 0,
				likes: 0,
				comments: 0,
			},
		],
	});

	assert.equal(hasStudioAnalyticsActivity(zeroHistory.totals), false);
	assert.equal(zeroHistory.series.length, 2);
});

test('studio-analytics utils detect activity, preserve UTC calendar dates, and format summaries', () => {
	assert.equal(
		hasStudioAnalyticsActivity({
			views: 0,
			subscribers: 1,
			likes: 0,
			comments: 0,
		}),
		true,
	);

	const parsed = parseUtcCalendarDate('2026-12-04T00:00:00.000Z');
	assert.ok(parsed);
	assert.equal(parsed.getFullYear(), 2026);
	assert.equal(parsed.getMonth(), 11);
	assert.equal(parsed.getDate(), 4);

	assert.equal(
		formatAnalyticsBucketDate('2026-12-04T00:00:00.000Z', 'day', 'axis'),
		'Dec 4',
	);
	assert.equal(
		formatAnalyticsBucketDate('2026-11-30T00:00:00.000Z', 'week', 'tooltip'),
		'Week of Nov 30, 2026',
	);

	const summary = buildAnalyticsSummaryText({
		range: '7d',
		granularity: 'day',
		startDate: '2026-11-28T00:00:00.000Z',
		endDate: '2026-12-04T00:00:00.000Z',
		totals: { views: 120, subscribers: 8, likes: 30, comments: 5 },
		series: Array.from({ length: 7 }, (_, i) => ({
			date: `2026-11-${String(28 + i).padStart(2, '0')}T00:00:00.000Z`,
			views: 0,
			subscribers: 0,
			likes: 0,
			comments: 0,
		})),
	});
	assert.match(summary, /Last 7 days/);
	assert.match(summary, /120 views/);
	assert.match(summary, /8 new subscribers/);
	assert.match(summary, /30 likes/);
	assert.match(summary, /5 comments/);
});

test('useStudioAnalytics uses keepPreviousData and studioQueryKeys.analytics', () => {
	const hookSource = readFileSync(
		new URL('../src/features/studio/hooks/useStudioAnalytics.ts', import.meta.url),
		'utf8',
	);
	assert.match(hookSource, /keepPreviousData/);
	assert.match(hookSource, /studioQueryKeys\.analytics\(range,\s*granularity\)/);
	assert.match(hookSource, /getStudioAnalytics/);
});
