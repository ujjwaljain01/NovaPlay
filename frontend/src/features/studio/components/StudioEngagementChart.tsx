import { useState } from 'react';
import { useReducedMotion } from 'motion/react';
import {
	Bar,
	BarChart,
	CartesianGrid,
	ReferenceLine,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from 'recharts';
import { formatViews } from '@/lib/format-views';
import type {
	AnalyticsGranularity,
	AnalyticsPoint,
	AnalyticsTotals,
} from '../types/studio.schemas';
import { formatAnalyticsBucketDate } from '../utils/studio-analytics.utils';
import {
	StudioChartAccessiblePanel,
	type ChartSeriesColumn,
} from './StudioChartAccessiblePanel';
import { StudioChartTooltip } from './StudioChartTooltip';

interface StudioEngagementChartProps {
	series: AnalyticsPoint[];
	totals: AnalyticsTotals;
	granularity: AnalyticsGranularity;
	summaryText: string;
}

export function StudioEngagementChart({
	series,
	totals,
	granularity,
	summaryText,
}: StudioEngagementChartProps) {
	const shouldReduceMotion = useReducedMotion();
	const [showLikes, setShowLikes] = useState(true);
	const [showComments, setShowComments] = useState(true);

	const toggleLikes = () => {
		if (showLikes && !showComments) return;
		setShowLikes((prev) => !prev);
	};

	const toggleComments = () => {
		if (showComments && !showLikes) return;
		setShowComments((prev) => !prev);
	};

	const columns: ChartSeriesColumn[] = [
		{
			key: 'likes',
			label: 'Likes',
			colorVar: 'var(--chart-2)',
			total: totals.likes,
			active: showLikes,
			onToggle: toggleLikes,
		},
		{
			key: 'comments',
			label: 'Comments',
			colorVar: 'var(--chart-5)',
			total: totals.comments,
			active: showComments,
			onToggle: toggleComments,
		},
	];

	return (
		<StudioChartAccessiblePanel
			title="Audience Engagement"
			description="Video likes and comments received across the period."
			summaryText={summaryText}
			series={series}
			granularity={granularity}
			columns={columns}
		>
			{(focusedDate) => (
				<div className="h-[260px] w-full min-w-0">
					<ResponsiveContainer width="100%" height={260}>
						<BarChart
							data={series}
							margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
						>
							<CartesianGrid
								vertical={false}
								stroke="var(--border)"
								strokeDasharray="3 3"
							/>
							<XAxis
								dataKey="date"
								tickFormatter={(value: string) =>
									formatAnalyticsBucketDate(
										value,
										granularity,
										'axis',
									)
								}
								minTickGap={24}
								tick={{
									fill: 'var(--muted-foreground)',
									fontSize: 11,
								}}
								tickLine={false}
								axisLine={false}
							/>
							<YAxis
								allowDecimals={false}
								width={44}
								tickFormatter={(value: number) =>
									formatViews(Number(value))
								}
								tick={{
									fill: 'var(--muted-foreground)',
									fontSize: 11,
								}}
								tickLine={false}
								axisLine={false}
							/>
							<Tooltip
								cursor={{
									fill: 'var(--surface-hover)',
									fillOpacity: 0.65,
								}}
								content={(tooltipProps) => (
									<StudioChartTooltip
										active={tooltipProps.active}
										label={tooltipProps.label}
										payload={tooltipProps.payload}
										granularity={granularity}
									/>
								)}
							/>
							{focusedDate ? (
								<ReferenceLine
									x={focusedDate}
									stroke="var(--ring)"
									strokeDasharray="3 3"
								/>
							) : null}
							{showLikes ? (
								<Bar
									dataKey="likes"
									name="Likes"
									fill="var(--chart-2)"
									radius={[3, 3, 0, 0]}
									maxBarSize={22}
									isAnimationActive={!shouldReduceMotion}
								/>
							) : null}
							{showComments ? (
								<Bar
									dataKey="comments"
									name="Comments"
									fill="var(--chart-5)"
									radius={[3, 3, 0, 0]}
									maxBarSize={22}
									isAnimationActive={!shouldReduceMotion}
								/>
							) : null}
						</BarChart>
					</ResponsiveContainer>
				</div>
			)}
		</StudioChartAccessiblePanel>
	);
}
