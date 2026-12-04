import { CONTENT_GRID_CLASSES } from '@/constants/content-grid';
import { VideoCardSkeleton } from './VideoCardSkeleton';

export interface VideoGridSkeletonProps {
	count?: number;
	ariaLabel?: string;
	className?: string;
}

/**
 * 3-column desktop video grid skeleton matching VideoGrid and library video pages.
 */
export function VideoGridSkeleton({
	count = 6,
	ariaLabel = 'Loading videos',
	className,
}: VideoGridSkeletonProps) {
	return (
		<div role="status" aria-busy="true" aria-label={ariaLabel} className={className}>
			<span className="sr-only">{ariaLabel}</span>
			<div aria-hidden="true" className={CONTENT_GRID_CLASSES.VIDEO}>
				{Array.from({ length: count }).map((_, index) => (
					<VideoCardSkeleton key={index} />
				))}
			</div>
		</div>
	);
}
