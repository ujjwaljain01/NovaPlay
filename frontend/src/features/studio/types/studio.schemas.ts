import { z } from 'zod';

export const StudioStatsSchema = z.object({
	videos: z.number(),
	totalViews: z.number(),
	subscriberCount: z.number(),
	totalComments: z.number(),
	totalLikes: z.number(),
});

export type StudioStats = z.infer<typeof StudioStatsSchema>;

export const AnalyticsRangeSchema = z.enum(['7d', '30d', '90d']);
export type AnalyticsRange = z.infer<typeof AnalyticsRangeSchema>;

export const AnalyticsGranularitySchema = z.enum(['day', 'week']);
export type AnalyticsGranularity = z.infer<typeof AnalyticsGranularitySchema>;

export const AnalyticsPointSchema = z.object({
	date: z.string(),
	views: z.number().int().nonnegative(),
	subscribers: z.number().int().nonnegative(),
	likes: z.number().int().nonnegative(),
	comments: z.number().int().nonnegative(),
});
export type AnalyticsPoint = z.infer<typeof AnalyticsPointSchema>;

export const AnalyticsTotalsSchema = z.object({
	views: z.number().int().nonnegative(),
	subscribers: z.number().int().nonnegative(),
	likes: z.number().int().nonnegative(),
	comments: z.number().int().nonnegative(),
});
export type AnalyticsTotals = z.infer<typeof AnalyticsTotalsSchema>;

export const StudioAnalyticsSchema = z.object({
	range: AnalyticsRangeSchema,
	granularity: AnalyticsGranularitySchema,
	startDate: z.string(),
	endDate: z.string(),
	totals: AnalyticsTotalsSchema,
	series: z.array(AnalyticsPointSchema),
});
export type StudioAnalytics = z.infer<typeof StudioAnalyticsSchema>;

export const StudioVideoSchema = z.object({
	_id: z.string(),
	title: z.string(),
	description: z.string().default(''),
	thumbnail: z.string(),
	thumbnailPublicId: z.string().optional(),
	videoFile: z.string().optional(),
	duration: z.number().default(0),
	views: z.number().default(0),
	isPublished: z.boolean(),
	createdAt: z.string(),
	updatedAt: z.string().optional(),
	likeCount: z.number().default(0),
	commentCount: z.number().default(0),
});

export type StudioVideo = z.infer<typeof StudioVideoSchema>;

export const StudioVideoListSchema = z.array(StudioVideoSchema);
