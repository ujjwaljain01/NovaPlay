import { format } from 'date-fns';
import type {
	AnalyticsGranularity,
	AnalyticsRange,
	AnalyticsTotals,
	StudioAnalytics,
} from '../types/studio.schemas';

export const ANALYTICS_RANGE_OPTIONS: ReadonlyArray<{
	value: AnalyticsRange;
	label: string;
	shortLabel: string;
	defaultGranularity: AnalyticsGranularity;
}> = [
	{
		value: '7d',
		label: 'Last 7 days',
		shortLabel: '7d',
		defaultGranularity: 'day',
	},
	{
		value: '30d',
		label: 'Last 30 days',
		shortLabel: '30d',
		defaultGranularity: 'day',
	},
	{
		value: '90d',
		label: 'Last 90 days',
		shortLabel: '90d',
		defaultGranularity: 'day',
	},
];

/**
 * Returns true when at least one analytics metric in the selected period is non-zero.
 */
export function hasStudioAnalyticsActivity(totals: AnalyticsTotals): boolean {
	return (
		totals.views > 0 ||
		totals.subscribers > 0 ||
		totals.likes > 0 ||
		totals.comments > 0
	);
}

/**
 * Parses a UTC ISO-8601 date string into a calendar-preserving local Date
 * so UTC bucket dates never shift backward in negative-offset timezones.
 */
export function parseUtcCalendarDate(isoDate: string): Date | null {
	const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
	if (!match) return null;
	const year = Number(match[1]);
	const month = Number(match[2]);
	const day = Number(match[3]);
	const parsed = new Date(year, month - 1, day);
	return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Formats an analytics bucket date for chart axes or tooltip headers.
 */
export function formatAnalyticsBucketDate(
	isoDate: string,
	granularity: AnalyticsGranularity,
	variant: 'axis' | 'tooltip' = 'axis',
): string {
	const calendarDate = parseUtcCalendarDate(isoDate);
	if (!calendarDate) return isoDate;

	if (variant === 'tooltip') {
		const formatted = format(calendarDate, 'MMM d, yyyy');
		return granularity === 'week' ? `Week of ${formatted}` : formatted;
	}

	return format(calendarDate, 'MMM d');
}

/**
 * Builds a concise screen-reader summary of period totals for an analytics response.
 */
export function buildAnalyticsSummaryText(analytics: StudioAnalytics): string {
	const rangeLabel =
		ANALYTICS_RANGE_OPTIONS.find((opt) => opt.value === analytics.range)
			?.label ?? analytics.range;
	const { views, subscribers, likes, comments } = analytics.totals;
	return `${rangeLabel} (${analytics.granularity}ly): ${views.toLocaleString()} views, ${subscribers.toLocaleString()} new subscribers, ${likes.toLocaleString()} likes, and ${comments.toLocaleString()} comments across ${analytics.series.length} buckets.`;
}
