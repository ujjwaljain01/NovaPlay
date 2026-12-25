import type { RefObject } from 'react';
import { Skeleton } from '@/components/ui/skeleton';

interface WatchPageSkeletonProps {
	stageRef?: RefObject<HTMLDivElement | null>;
}

export function WatchPageSkeleton({ stageRef }: WatchPageSkeletonProps = {}) {
	return (
		<div className="mx-auto max-w-360 px-6 py-6 xl:px-8">
			<div className="flex flex-col gap-6 xl:flex-row">
				<div className="min-w-0 flex-1 space-y-6">
					<div ref={stageRef} className="aspect-video w-full overflow-hidden rounded-[4px]">
						<Skeleton className="h-full w-full rounded-[4px]" />
					</div>

					<div className="space-y-2">
						<Skeleton className="h-7 w-3/4 rounded-[3px]" />
						<div className="flex items-center justify-between">
							<Skeleton className="h-4 w-40 rounded" />
							<div className="flex items-center gap-2">
								<Skeleton className="h-8 w-28 rounded-[3px]" />
								<Skeleton className="h-8 w-20 rounded-[3px]" />
								<Skeleton className="h-8 w-20 rounded-[3px]" />
							</div>
						</div>
					</div>

					<Skeleton className="h-36 w-full rounded-[3px]" />

					<div className="space-y-4 pt-4">
						<Skeleton className="h-5 w-32 rounded" />
						<Skeleton className="h-16 w-full rounded-[3px]" />
						{Array.from({ length: 3 }).map((_, i) => (
							<div key={i} className="flex gap-3">
								<Skeleton className="h-9 w-9 shrink-0 rounded-full" />
								<div className="flex-1 space-y-2">
									<Skeleton className="h-3 w-24 rounded" />
									<Skeleton className="h-3.5 w-full rounded" />
									<Skeleton className="h-3.5 w-2/3 rounded" />
								</div>
							</div>
						))}
					</div>
				</div>

				<div className="w-full shrink-0 space-y-3 xl:w-110">
					<Skeleton className="h-5 w-20 rounded" />
					{Array.from({ length: 4 }).map((_, i) => (
						<div key={i} className="grid grid-cols-[minmax(0,65fr)_minmax(0,35fr)] items-start gap-3 p-1.5">
							<Skeleton className="aspect-video w-full rounded-sm" />
							<div className="min-w-0 space-y-2 py-1">
								<Skeleton className="h-4 w-full rounded" />
								<Skeleton className="h-4 w-4/5 rounded" />
								<Skeleton className="h-3 w-3/4 rounded" />
								<Skeleton className="h-3 w-2/3 rounded" />
							</div>
						</div>
					))}
				</div>
			</div>
		</div>
	);
}
