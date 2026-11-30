import { Skeleton } from '@/components/ui/skeleton';

interface VideoCardSkeletonProps {
	layout?: 'vertical' | 'horizontal';
}

export function VideoCardSkeleton({ layout = 'vertical' }: VideoCardSkeletonProps) {
	if (layout === 'horizontal') {
		return (
			<div className="flex items-start gap-3 p-1.5">
				<Skeleton className="aspect-video w-[65%] shrink-0 rounded-[4px]" />
				<div className="w-[35%] min-w-0 space-y-2 py-1">
					<Skeleton className="h-4 w-full rounded" />
					<Skeleton className="h-4 w-4/5 rounded" />
					<Skeleton className="h-3 w-3/4 rounded" />
					<Skeleton className="h-3 w-2/3 rounded" />
				</div>
			</div>
		);
	}

	return (
		<div className="flex flex-col space-y-3">
			<Skeleton className="aspect-video w-full rounded-[4px]" />
			<div className="flex items-start gap-3">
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
