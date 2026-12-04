import type { AnalyticsGranularity } from '../types/studio.schemas';
import { formatAnalyticsBucketDate } from '../utils/studio-analytics.utils';

export interface ChartTooltipItem {
	name?: string | number;
	value?: number | string | ReadonlyArray<number | string>;
	color?: string;
	dataKey?: unknown;
}

export interface StudioChartTooltipProps {
	active?: boolean;
	label?: string | number;
	payload?: ReadonlyArray<ChartTooltipItem>;
	granularity: AnalyticsGranularity;
}

export function StudioChartTooltip({
	active,
	label,
	payload,
	granularity,
}: StudioChartTooltipProps) {
	if (!active || !payload || payload.length === 0) {
		return null;
	}

	const formattedLabel =
		typeof label === 'string'
			? formatAnalyticsBucketDate(label, granularity, 'tooltip')
			: String(label ?? '');

	return (
		<div className="min-w-[168px] rounded-[3px] border border-[var(--border)] bg-[var(--popover)] px-3 py-2 text-xs text-[var(--popover-foreground)] shadow-md">
			<p className="mb-1.5 font-medium text-[var(--foreground)]">
				{formattedLabel}
			</p>
			<div className="space-y-1">
				{payload.map((entry, index) => {
					const rawValue = Array.isArray(entry.value)
						? entry.value[0]
						: entry.value;
					const numericValue = Number(rawValue ?? 0);
					const keyLabel =
						typeof entry.dataKey === 'string' ||
						typeof entry.dataKey === 'number'
							? String(entry.dataKey)
							: String(entry.name ?? index);
					return (
						<div
							key={keyLabel}
							className="flex items-center justify-between gap-4"
						>
							<span className="flex items-center gap-1.5 text-[var(--muted-foreground)]">
								<span
									aria-hidden="true"
									className="h-2 w-2 shrink-0 rounded-full"
									style={{
										backgroundColor:
											entry.color ?? 'var(--chart-1)',
									}}
								/>
								<span>{String(entry.name ?? keyLabel)}</span>
							</span>
							<span className="tabular-nums font-medium text-[var(--foreground)]">
								{Number.isFinite(numericValue)
									? numericValue.toLocaleString()
									: '0'}
							</span>
						</div>
					);
				})}
			</div>
		</div>
	);
}
