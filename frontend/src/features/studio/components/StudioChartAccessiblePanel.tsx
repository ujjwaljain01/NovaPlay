import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ListIcon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type {
	AnalyticsGranularity,
	AnalyticsPoint,
} from '../types/studio.schemas';
import { formatAnalyticsBucketDate } from '../utils/studio-analytics.utils';

export interface ChartSeriesColumn {
	key: keyof Pick<AnalyticsPoint, 'views' | 'subscribers' | 'likes' | 'comments'>;
	label: string;
	colorVar: string;
	total: number;
	active: boolean;
	onToggle: () => void;
}

interface StudioChartAccessiblePanelProps {
	title: string;
	description: string;
	summaryText: string;
	series: AnalyticsPoint[];
	granularity: AnalyticsGranularity;
	columns: ChartSeriesColumn[];
	children: ReactNode | ((focusedDate: string | null) => ReactNode);
}

export function StudioChartAccessiblePanel({
	title,
	description,
	summaryText,
	series,
	granularity,
	columns,
	children,
}: StudioChartAccessiblePanelProps) {
	const headingId = useId();
	const tableId = useId();
	const [showTable, setShowTable] = useState(false);
	const [focusedBucketIndex, setFocusedBucketIndex] = useState<number | null>(
		null,
	);

	const activeColumns = columns.filter((col) => col.active);
	const clampedIndex =
		focusedBucketIndex !== null && series.length > 0
			? Math.min(Math.max(focusedBucketIndex, 0), series.length - 1)
			: null;
	const focusedPoint = clampedIndex !== null ? series[clampedIndex] : null;

	const handleChartKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		if (series.length === 0) return;

		if (event.key === 'ArrowRight') {
			event.preventDefault();
			setFocusedBucketIndex((prev) =>
				prev === null ? 0 : Math.min(prev + 1, series.length - 1),
			);
		} else if (event.key === 'ArrowLeft') {
			event.preventDefault();
			setFocusedBucketIndex((prev) =>
				prev === null ? series.length - 1 : Math.max(prev - 1, 0),
			);
		} else if (event.key === 'Home') {
			event.preventDefault();
			setFocusedBucketIndex(0);
		} else if (event.key === 'End') {
			event.preventDefault();
			setFocusedBucketIndex(series.length - 1);
		} else if (event.key === 'Escape') {
			setFocusedBucketIndex(null);
		}
	};

	return (
		<section
			aria-labelledby={headingId}
			className="min-w-0 rounded-[4px] border border-[var(--border)] bg-[var(--card)] p-5"
		>
			<p className="sr-only">{summaryText}</p>

			<div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
				<div className="min-w-0 space-y-0.5">
					<h3
						id={headingId}
						className="text-sm font-semibold tracking-[-0.01em] text-[var(--foreground)]"
					>
						{title}
					</h3>
					<p className="text-xs text-[var(--muted-foreground)]">
						{description}
					</p>
				</div>

				<Button
					type="button"
					variant="ghost"
					size="sm"
					aria-expanded={showTable}
					aria-controls={tableId}
					onClick={() => setShowTable((prev) => !prev)}
					className="min-h-11 shrink-0 gap-1.5 self-start rounded-[3px] px-2.5 text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] sm:min-h-8"
				>
					<ListIcon size={14} aria-hidden="true" />
					<span>{showTable ? 'Show chart' : 'View table'}</span>
				</Button>
			</div>

			<div
				className="mt-3 flex flex-wrap items-center gap-2"
				role="group"
				aria-label={`${title} series toggles`}
			>
				{columns.map((col) => (
					<button
						key={col.key}
						type="button"
						aria-pressed={col.active}
						onClick={col.onToggle}
						className={cn(
							'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[3px] border px-2.5 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] sm:min-h-8',
							col.active
								? 'border-[var(--border)] bg-[var(--secondary)] text-[var(--foreground)]'
								: 'border-transparent bg-transparent text-[var(--muted-foreground)] opacity-70 hover:border-[var(--border)] hover:opacity-100',
						)}
					>
						<span
							aria-hidden="true"
							className="h-2 w-2 rounded-full"
							style={{ backgroundColor: col.colorVar }}
						/>
						<span>{col.label}</span>
						<span className="tabular-nums font-semibold">
							{col.total.toLocaleString()}
						</span>
					</button>
				))}
			</div>

			{showTable ? (
				<div
					id={tableId}
					className="mt-4 max-h-[260px] overflow-auto rounded-[3px] border border-[var(--border)]"
				>
					<table className="w-full border-collapse text-left text-xs">
						<thead className="sticky top-0 bg-[var(--secondary)] text-[var(--muted-foreground)]">
							<tr>
								<th scope="col" className="px-3 py-2 font-medium">
									Date
								</th>
								{activeColumns.map((col) => (
									<th
										key={col.key}
										scope="col"
										className="px-3 py-2 text-right font-medium"
									>
										{col.label}
									</th>
								))}
							</tr>
						</thead>
						<tbody className="divide-y divide-[var(--border)]">
							{series.map((point) => (
								<tr
									key={point.date}
									className="hover:bg-[var(--surface-hover)]"
								>
									<td className="px-3 py-2 text-[var(--foreground)]">
										{formatAnalyticsBucketDate(
											point.date,
											granularity,
											'tooltip',
										)}
									</td>
									{activeColumns.map((col) => (
										<td
											key={col.key}
											className="tabular-nums px-3 py-2 text-right text-[var(--foreground)]"
										>
											{point[col.key].toLocaleString()}
										</td>
									))}
								</tr>
							))}
						</tbody>
					</table>
				</div>
			) : (
				<div className="mt-4 space-y-2">
					<div
						tabIndex={0}
						role="group"
						aria-label={`${title} interactive chart. Use Left and Right arrow keys to inspect individual dates.`}
						onKeyDown={handleChartKeyDown}
						onFocus={() => {
							if (focusedBucketIndex === null && series.length > 0) {
								setFocusedBucketIndex(series.length - 1);
							}
						}}
						onBlur={() => setFocusedBucketIndex(null)}
						className="min-w-0 rounded-[3px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
					>
						{typeof children === 'function'
							? children(focusedPoint?.date ?? null)
							: children}
					</div>

					<div
						aria-live="polite"
						className="flex min-h-6 flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted-foreground)]"
					>
						{focusedPoint ? (
							<>
								<span className="font-medium text-[var(--foreground)]">
									{formatAnalyticsBucketDate(
										focusedPoint.date,
										granularity,
										'tooltip',
									)}
								</span>
								<span className="tabular-nums">
									{activeColumns
										.map(
											(col) =>
												`${col.label}: ${focusedPoint[col.key].toLocaleString()}`,
										)
										.join(' · ')}
								</span>
							</>
						) : (
							<span>
								Focus chart and use arrow keys to step through dates
							</span>
						)}
					</div>
				</div>
			)}
		</section>
	);
}
