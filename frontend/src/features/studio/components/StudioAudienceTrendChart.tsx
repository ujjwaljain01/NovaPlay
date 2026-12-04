import { useId, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import {
	Area,
	AreaChart,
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

interface StudioAudienceTrendChartProps {
	series: AnalyticsPoint[];
	totals: AnalyticsTotals;
	granularity: AnalyticsGranularity;
	summaryText: string;
}

export function StudioAudienceTrendChart({
	series,
	totals,
	granularity,
	summaryText,
}: StudioAudienceTrendChartProps) {
	const shouldReduceMotion = useReducedMotion();
	const viewsGradientId = useId();
	const subsGradientId = useId();

	const [showViews, setShowViews] = useState(true);
	const [showSubscribers, setShowSubscribers] = useState(true);

	const toggleViews = () => {
		if (showViews && !showSubscribers) return;
		setShowViews((prev) => !prev);
	};

	const toggleSubscribers = () => {
		if (showSubscribers && !showViews) return;
		setShowSubscribers((prev) => !prev);
	};

	const columns: ChartSeriesColumn[] = [
		{
			key: 'views',
			label: 'Views',
			colorVar: 'var(--chart-1)',
			total: totals.views,
			active: showViews,
			onToggle: toggleViews,
		},
		{
			key: 'subscribers',
			label: 'Subscribers',
			colorVar: 'var(--chart-3)',
			total: totals.subscribers,
			active: showSubscribers,
			onToggle: toggleSubscribers,
		},
	];

	return (
		<StudioChartAccessiblePanel
			title="Audience & Reach"
			description="Views and new subscribers over the selected window."
			summaryText={summaryText}
			series={series}
			granularity={granularity}
			columns={columns}
		>
			{(focusedDate) => (
				<div className="h-[260px] w-full min-w-0">
					<ResponsiveContainer width="100%" height={260}>
						<AreaChart
							data={series}
							margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
						>
							<defs>
								<linearGradient
									id={viewsGradientId}
									x1="0"
									y1="0"
									x2="0"
									y2="1"
								>
									<stop
										offset="5%"
										stopColor="var(--chart-1)"
										stopOpacity={0.28}
									/>
									<stop
										offset="95%"
										stopColor="var(--chart-1)"
										stopOpacity={0.02}
									/>
								</linearGradient>
								<linearGradient
									id={subsGradientId}
									x1="0"
									y1="0"
									x2="0"
									y2="1"
								>
									<stop
										offset="5%"
										stopColor="var(--chart-3)"
										stopOpacity={0.24}
									/>
									<stop
										offset="95%"
										stopColor="var(--chart-3)"
										stopOpacity={0.02}
									/>
								</linearGradient>
							</defs>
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
									stroke: 'var(--border)',
									strokeWidth: 1,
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
							{showViews ? (
								<Area
									type="monotone"
									dataKey="views"
									name="Views"
									stroke="var(--chart-1)"
									strokeWidth={2}
									fill={`url(#${viewsGradientId})`}
									isAnimationActive={!shouldReduceMotion}
									activeDot={{ r: 4, strokeWidth: 0 }}
								/>
							) : null}
							{showSubscribers ? (
								<Area
									type="monotone"
									dataKey="subscribers"
									name="Subscribers"
									stroke="var(--chart-3)"
									strokeWidth={2}
									fill={`url(#${subsGradientId})`}
									isAnimationActive={!shouldReduceMotion}
									activeDot={{ r: 4, strokeWidth: 0 }}
								/>
							) : null}
						</AreaChart>
					</ResponsiveContainer>
				</div>
			)}
		</StudioChartAccessiblePanel>
	);
}
