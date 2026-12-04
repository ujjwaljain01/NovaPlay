import { useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarBlankIcon, UploadSimpleIcon } from '@/components/icons';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingTransition } from '@/components/common/LoadingTransition';
import { QueryErrorState } from '@/components/common/QueryErrorState';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ROUTES } from '@/routes/route-paths';
import { useStudioAnalytics } from '../hooks/useStudioAnalytics';
import type {
	AnalyticsGranularity,
	AnalyticsRange,
} from '../types/studio.schemas';
import {
	ANALYTICS_RANGE_OPTIONS,
	buildAnalyticsSummaryText,
	hasStudioAnalyticsActivity,
} from '../utils/studio-analytics.utils';
import { StudioAudienceTrendChart } from './StudioAudienceTrendChart';
import { StudioEngagementChart } from './StudioEngagementChart';
import { StudioAnalyticsSkeleton } from './StudioSkeletons';

interface StudioAnalyticsSectionProps {
	hasLifetimeViews?: boolean;
}

export function StudioAnalyticsSection({
	hasLifetimeViews = false,
}: StudioAnalyticsSectionProps) {
	const navigate = useNavigate();
	const headingId = useId();
	const [range, setRange] = useState<AnalyticsRange>('30d');
	const [granularity, setGranularity] = useState<AnalyticsGranularity>('day');

	const {
		data: analytics,
		isLoading,
		isError,
		isFetching,
		refetch,
	} = useStudioAnalytics(range, granularity);

	const handleRangeChange = (nextRange: AnalyticsRange) => {
		setRange(nextRange);
		if (nextRange === '7d' && granularity === 'week') {
			setGranularity('day');
		}
	};

	const activeOption =
		ANALYTICS_RANGE_OPTIONS.find((option) => option.value === range) ??
		ANALYTICS_RANGE_OPTIONS[1];

	const hasActivity = analytics
		? hasStudioAnalyticsActivity(analytics.totals)
		: false;
	const summaryText = analytics ? buildAnalyticsSummaryText(analytics) : '';

	return (
		<section aria-labelledby={headingId} className="space-y-4">
			<LoadingTransition
				isLoading={isLoading}
				size="md"
				placement="section"
				ariaLabel="Loading studio analytics"
				loader={<StudioAnalyticsSkeleton />}
			>
				{isError && !analytics ? (
					<div className="space-y-3">
						<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
							<div className="space-y-0.5">
								<h2
									id={headingId}
									className="section-title text-[var(--foreground)]"
								>
									Channel Performance
								</h2>
								<p className="text-xs text-[var(--muted-foreground)]">
									Track views, subscriber growth, and engagement over time.
								</p>
							</div>
						</div>
						<QueryErrorState
							icon={<CalendarBlankIcon size={24} aria-hidden="true" />}
							title="Unable to load channel analytics"
							description="Please check your connection and try again."
							compact
							isRetrying={isFetching}
							onRetry={() => void refetch()}
						/>
					</div>
				) : (
					<div className="space-y-4">
						<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
							<div className="space-y-0.5">
								<div className="flex items-center gap-2">
									<h2
										id={headingId}
										className="section-title text-[var(--foreground)]"
									>
										Channel Performance
									</h2>
									{isFetching ? (
										<span
											aria-live="polite"
											className="text-xs text-[var(--muted-foreground)]"
										>
											Updating...
										</span>
									) : null}
								</div>
								<p className="text-xs text-[var(--muted-foreground)]">
									{activeOption.label} ·{' '}
									{granularity === 'week' ? 'Weekly' : 'Daily'} UTC buckets
								</p>
							</div>

							<div className="flex flex-wrap items-center gap-2">
								<div
									role="group"
									aria-label="Analytics date range"
									className="inline-flex w-full rounded-[3px] border border-[var(--border)] bg-[var(--card)] p-0.5 sm:w-auto"
								>
									{ANALYTICS_RANGE_OPTIONS.map((option) => {
										const isSelected = range === option.value;
										return (
											<button
												key={option.value}
												type="button"
												aria-pressed={isSelected}
												onClick={() => handleRangeChange(option.value)}
												className={cn(
													'min-h-11 flex-1 cursor-pointer rounded-[2px] px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] sm:min-h-8 sm:flex-initial',
													isSelected
														? 'bg-[var(--secondary)] text-[var(--foreground)]'
														: 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]',
												)}
											>
												{option.shortLabel}
											</button>
										);
									})}
								</div>

								{range !== '7d' ? (
									<div
										role="group"
										aria-label="Analytics bucket granularity"
										className="inline-flex w-full rounded-[3px] border border-[var(--border)] bg-[var(--card)] p-0.5 sm:w-auto"
									>
										{(['day', 'week'] as const).map((unit) => {
											const isSelected = granularity === unit;
											return (
												<button
													key={unit}
													type="button"
													aria-pressed={isSelected}
													onClick={() => setGranularity(unit)}
													className={cn(
														'min-h-11 flex-1 cursor-pointer rounded-[2px] px-2.5 text-xs font-medium capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] sm:min-h-8 sm:flex-initial',
														isSelected
															? 'bg-[var(--secondary)] text-[var(--foreground)]'
															: 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]',
													)}
												>
													{unit === 'day' ? 'Daily' : 'Weekly'}
												</button>
											);
										})}
									</div>
								) : null}
							</div>
						</div>

						{!analytics || !hasActivity ? (
							<EmptyState
								icon={
									<CalendarBlankIcon
										size={40}
										aria-hidden="true"
									/>
								}
								title="No channel activity in this period"
								description={
									hasLifetimeViews
										? 'Daily view trends start recording from new playback activity, and no new engagement was recorded in this window.'
										: 'Trend charts appear here once your channel receives views, new subscribers, likes, or comments.'
								}
								action={
									range !== '90d' ? (
										<Button
											type="button"
											variant="outline"
											size="sm"
											onClick={() => handleRangeChange('90d')}
											className="min-h-11 gap-2 rounded-[3px] sm:min-h-9"
										>
											<CalendarBlankIcon
												size={16}
												aria-hidden="true"
											/>
											<span>View last 90 days</span>
										</Button>
									) : (
										<Button
											type="button"
											variant="default"
											size="sm"
											onClick={() =>
												navigate(ROUTES.CREATE_VIDEO)
											}
											className="min-h-11 gap-2 rounded-[3px] sm:min-h-9"
										>
											<UploadSimpleIcon
												size={16}
												aria-hidden="true"
											/>
											<span>Upload a video</span>
										</Button>
									)
								}
							/>
						) : (
							<div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
								<StudioAudienceTrendChart
									series={analytics.series}
									totals={analytics.totals}
									granularity={analytics.granularity}
									summaryText={summaryText}
								/>
								<StudioEngagementChart
									series={analytics.series}
									totals={analytics.totals}
									granularity={analytics.granularity}
									summaryText={summaryText}
								/>
							</div>
						)}
					</div>
				)}
			</LoadingTransition>
		</section>
	);
}
