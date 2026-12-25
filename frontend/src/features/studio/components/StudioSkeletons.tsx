import { Skeleton } from '@/components/ui/skeleton';

/**
 * 5-card KPI grid skeleton matching StudioStatsGrid.
 */
export function StudioStatsSkeleton() {
	return (
		<div role="status" aria-busy="true" aria-label="Loading studio stats">
			<span className="sr-only">Loading studio stats</span>
			<div
				aria-hidden="true"
				className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
			>
				{Array.from({ length: 5 }).map((_, index) => (
					<div
						key={index}
						className="rounded-[4px] border border-[var(--border)] bg-[var(--card)] p-6 space-y-3"
					>
						<div className="flex items-center justify-between">
							<Skeleton className="h-3.5 w-20 rounded-[3px] bg-[var(--skeleton)]" />
							<Skeleton className="h-4 w-4 rounded-[2px] bg-[var(--skeleton)]" />
						</div>
						<Skeleton className="h-8 w-24 rounded-[3px] bg-[var(--skeleton)]" />
					</div>
				))}
			</div>
		</div>
	);
}

/**
 * Video management list skeleton matching StudioVideosTable.
 */
export function StudioTableSkeleton({ rows = 4 }: { rows?: number }) {
	return (
		<div role="status" aria-busy="true" aria-label="Loading your videos">
			<span className="sr-only">Loading your videos</span>
			<div aria-hidden="true" className="space-y-4">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div className="flex items-center gap-2">
						<Skeleton className="h-9 w-44 rounded-[3px] bg-[var(--skeleton)]" />
						<Skeleton className="h-9 w-32 rounded-[3px] bg-[var(--skeleton)]" />
					</div>
					<Skeleton className="h-9 w-56 rounded-[3px] bg-[var(--skeleton)]" />
				</div>
				<div className="space-y-3">
					{Array.from({ length: rows }).map((_, index) => (
						<div
							key={index}
							className="flex items-center justify-between gap-4 rounded-[3px] border border-[var(--border)] bg-[var(--card)] p-3 sm:p-4"
						>
							<div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
								<Skeleton className="aspect-video w-24 shrink-0 rounded-[4px] bg-[var(--skeleton)] sm:w-36" />
								<div className="flex-1 space-y-2">
									<Skeleton className="h-4 w-2/3 rounded-[3px] bg-[var(--skeleton)]" />
									<Skeleton className="h-3 w-1/3 rounded-[3px] bg-[var(--skeleton)]" />
									<Skeleton className="h-3 w-44 max-w-full rounded-[3px] bg-[var(--skeleton)]" />
								</div>
							</div>
							<div className="hidden shrink-0 flex-col items-end gap-1.5 sm:flex">
								<Skeleton className="h-5 w-16 rounded-[3px] bg-[var(--skeleton)]" />
								<Skeleton className="h-5 w-14 rounded-[3px] bg-[var(--skeleton)]" />
							</div>
						</div>
					))}
				</div>
			</div>
		</div>
	);
}

/**
 * Studio tweet list skeleton matching StudioTweetsManager.
 */
export function StudioTweetsSkeleton({ count = 3 }: { count?: number }) {
	return (
		<div role="status" aria-busy="true" aria-label="Loading your tweets">
			<span className="sr-only">Loading your tweets</span>
			<div aria-hidden="true" className="space-y-3">
				{Array.from({ length: count }).map((_, index) => (
					<div
						key={index}
						className="rounded-[3px] border border-[var(--border)] bg-[var(--card)] p-4 space-y-2.5"
					>
						<Skeleton className="h-4 w-full rounded-[3px] bg-[var(--skeleton)]" />
						<Skeleton className="h-4 w-3/4 rounded-[3px] bg-[var(--skeleton)]" />
						<div className="flex items-center justify-between pt-1">
							<Skeleton className="h-3 w-24 rounded-[3px] bg-[var(--skeleton)]" />
							<Skeleton className="h-7 w-20 rounded-[3px] bg-[var(--skeleton)]" />
						</div>
					</div>
				))}
			</div>
		</div>
	);
}

/**
 * Time-series analytics skeleton matching StudioAnalyticsSection.
 */
export function StudioAnalyticsSkeleton() {
	return (
		<div
			role="status"
			aria-busy="true"
			aria-label="Loading studio analytics"
		>
			<span className="sr-only">Loading studio analytics</span>
			<div aria-hidden="true" className="space-y-4">
				<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
					<div className="space-y-1.5">
						<Skeleton className="h-5 w-40 rounded-[3px] bg-[var(--skeleton)]" />
						<Skeleton className="h-3.5 w-64 max-w-full rounded-[3px] bg-[var(--skeleton)]" />
					</div>
					<Skeleton className="h-11 w-full rounded-[3px] bg-[var(--skeleton)] sm:h-9 sm:w-52" />
				</div>

				<div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
					{Array.from({ length: 2 }).map((_, index) => (
						<div
							key={index}
							className="min-w-0 rounded-[4px] border border-[var(--border)] bg-[var(--card)] p-5 space-y-4"
						>
							<div className="flex items-start justify-between gap-3">
								<div className="space-y-1.5">
									<Skeleton className="h-4 w-36 rounded-[3px] bg-[var(--skeleton)]" />
									<Skeleton className="h-3 w-48 rounded-[3px] bg-[var(--skeleton)]" />
								</div>
								<Skeleton className="h-7 w-24 rounded-[3px] bg-[var(--skeleton)]" />
							</div>
							<Skeleton className="h-[260px] w-full rounded-[3px] bg-[var(--skeleton)]" />
						</div>
					))}
				</div>
			</div>
		</div>
	);
}
