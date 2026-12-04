import { Skeleton } from '@/components/ui/skeleton';

export function TweetCardSkeleton() {
	return (
		<div className="flex flex-col justify-between rounded-[4px] border border-border/60 bg-card/50 p-5 shadow-none">
			<div>
				<div className="mb-3.5 flex items-start justify-between gap-3">
					<div className="flex items-start gap-3">
						<Skeleton className="h-9 w-9 shrink-0 rounded-full" />
						<div className="space-y-1.5">
							<Skeleton className="h-4 w-28 rounded-[3px]" />
							<Skeleton className="h-3 w-20 rounded-[3px]" />
						</div>
					</div>
					<div className="flex items-center gap-1.5">
						<Skeleton className="h-3 w-10 rounded-[3px]" />
						<Skeleton className="h-7 w-7 rounded-[3px]" />
					</div>
				</div>
				<div className="ml-12 space-y-2">
					<Skeleton className="h-4 w-full rounded-[3px]" />
					<Skeleton className="h-4 w-5/6 rounded-[3px]" />
					<Skeleton className="h-4 w-3/4 rounded-[3px]" />
				</div>
			</div>

			<div className="ml-12 mt-4 flex items-center justify-between border-t border-border/40 pt-3">
				<Skeleton className="h-7 w-14 rounded-[3px]" />
				<Skeleton className="h-7 w-14 rounded-[3px]" />
				<Skeleton className="h-7 w-8 rounded-[3px]" />
			</div>
		</div>
	);
}
