import { Skeleton } from '@/components/ui/skeleton';

interface VideoCardSkeletonProps {
	layout?: 'vertical' | 'horizontal';
}

export function VideoCardSkeleton({ layout = 'vertical' }: VideoCardSkeletonProps) {
	if (layout === 'horizontal') {
		return (
			<div className="grid grid-cols-[minmax(0,55fr)_minmax(0,45fr)] items-stretch gap-3 rounded-[4px] border border-border/40 p-1.5 sm:gap-3.5 sm:p-2">
				<Skeleton className="aspect-video w-full rounded-[4px]" />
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
		<div className="flex flex-col rounded-[4px] border border-border/40 p-2.5">
			<Skeleton className="aspect-video w-full rounded-[4px]" />
			<div className="mt-3 flex items-start gap-2.5 pt-1.5">
				<Skeleton className="h-9 w-9 shrink-0 rounded-full" />
				<div className="flex-1 space-y-2 pt-0.5">
					<Skeleton className="h-4 w-full rounded-[3px]" />
					<Skeleton className="h-3 w-2/3 rounded-[3px]" />
					<Skeleton className="h-3 w-1/3 rounded-[3px]" />
				</div>
			</div>
		</div>
	);
}
