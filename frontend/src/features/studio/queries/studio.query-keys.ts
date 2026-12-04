import type {
	AnalyticsGranularity,
	AnalyticsRange,
} from '../types/studio.schemas';

export const studioQueryKeys = {
	all: ['studio'] as const,

	stats: () => [...studioQueryKeys.all, 'stats'] as const,

	analytics: (
		range: AnalyticsRange = '30d',
		granularity: AnalyticsGranularity = 'day',
	) => [...studioQueryKeys.all, 'analytics', range, granularity] as const,

	videos: () => [...studioQueryKeys.all, 'videos'] as const,
};
