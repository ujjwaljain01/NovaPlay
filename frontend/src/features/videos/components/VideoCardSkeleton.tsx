import { Skeleton } from '@/components/ui/skeleton';

interface VideoCardSkeletonProps {
	layout?: 'vertical' | 'horizontal';
}

export function VideoCardSkeleton({ layout = 'vertical' }: VideoCardSkeletonProps) {
	if (layout === 'horizontal') {
		return (
			<div className="grid grid-cols-[minmax(0,55fr)_minmax(0,45fr)] items-stretch gap-3 rounded-[4px] border border-border/50 bg-card/30 p-1.5 sm:gap-3.5 sm:p-2">
				<div className="relative aspect-video w-full overflow-hidden rounded-[4px]">
					<Skeleton className="h-full w-full rounded-[4px]" />
					<Skeleton className="absolute right-1.5 bottom-1.5 h-4 w-9 rounded-[2px]" />
				</div>
				<div className="flex min-w-0 flex-col justify-between gap-2 py-0.5">
					<div className="space-y-1.5">
						<Skeleton className="h-4 w-full rounded-[3px]" />
						<Skeleton className="h-4 w-4/5 rounded-[3px]" />
					</div>
					<div className="space-y-1.5">
						<Skeleton className="h-3 w-3/4 rounded-[3px]" />
						<Skeleton className="h-3 w-2/3 rounded-[3px]" />
					</div>
				</div>
			</div>
		);
	}

	return (
		<div className="flex flex-col rounded-[4px] border border-border/50 bg-card/30 p-2.5">
			<div className="relative aspect-video w-full overflow-hidden rounded-[4px]">
				<Skeleton className="h-full w-full rounded-[4px]" />
				<Skeleton className="absolute right-2 bottom-2 h-5 w-10 rounded-[2px]" />
			</div>
			<div className="mt-3 flex items-start justify-between gap-1.5 pt-1.5">
				<div className="flex min-w-0 flex-1 items-start gap-2.5">
					<div className="shrink-0 pt-0.5">
						<Skeleton className="h-9 w-9 rounded-full" />
					</div>
					<div className="min-w-0 flex-1 space-y-1.5">
						<Skeleton className="h-[18px] w-full rounded-[3px]" />
						<Skeleton className="h-[18px] w-4/5 rounded-[3px]" />
						<Skeleton className="mt-1.5 h-3 w-1/2 rounded-[3px]" />
						<Skeleton className="mt-0.5 h-3 w-2/5 rounded-[3px]" />
					</div>
				</div>
				<Skeleton className="h-6 w-6 shrink-0 rounded-[3px]" />
			</div>
		</div>
	);
}
