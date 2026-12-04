import { useMemo, useState } from 'react';
import { PrefetchLink } from '@/components/common/PrefetchLink';
import {
	EyeIcon,
	EyeSlashIcon,
	PencilSimpleIcon,
	TrashIcon,
	VideoCameraIcon,
} from '@/components/icons';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingTransition } from '@/components/common/LoadingTransition';
import { QueryErrorState } from '@/components/common/QueryErrorState';
import { Button } from '@/components/ui/button';
import { formatUploadTime } from '@/lib/format-upload-time';
import { formatViews } from '@/lib/format-views';
import { cn } from '@/lib/utils';
import type { StudioVideo } from '../types/studio.schemas';
import { StudioTableSkeleton } from './StudioSkeletons';

interface StudioVideosTableProps {
	videos: StudioVideo[];
	isLoading: boolean;
	isError: boolean;
	isRetrying?: boolean;
	onRetry?: () => void;
	onEdit: (video: StudioVideo) => void;
	onDelete: (video: StudioVideo) => void;
}

type StudioVideoSort = 'latest' | 'most-viewed' | 'trending';

export function StudioVideosTable({
	videos,
	isLoading,
	isError,
	isRetrying = false,
	onRetry,
	onEdit,
	onDelete,
}: StudioVideosTableProps) {
	const [sortBy, setSortBy] = useState<StudioVideoSort>('latest');
	const [trendingReferenceTime, setTrendingReferenceTime] = useState<number>();
	const sortedVideos = useMemo(() => {
		const sorted = [...videos];
		if (sortBy === 'most-viewed') {
			return sorted.sort((a, b) => b.views - a.views);
		}
		if (sortBy === 'trending' && trendingReferenceTime !== undefined) {
			const getVelocity = (video: StudioVideo) => {
				const hoursSincePublished = Math.max(
					0,
					(trendingReferenceTime - new Date(video.createdAt).getTime()) /
						3_600_000,
				);
				return video.views / Math.pow(hoursSincePublished + 2, 1.5);
			};
			return sorted.sort((a, b) => getVelocity(b) - getVelocity(a));
		}
		return sorted.sort(
			(a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
		);
	}, [videos, sortBy, trendingReferenceTime]);

	return (
		<LoadingTransition
			isLoading={isLoading}
			size="md"
			placement="section"
			ariaLabel="Loading your videos"
			loader={<StudioTableSkeleton />}
		>
			{isError ? (
				onRetry ? (
					<QueryErrorState
						icon={<VideoCameraIcon size={24} aria-hidden="true" />}
						title="Unable to load your videos"
						description="Please check your connection and try again."
						compact
						isRetrying={isRetrying}
						onRetry={onRetry}
					/>
				) : (
					<EmptyState
						icon={<VideoCameraIcon size={40} />}
						title="Unable to load your videos"
						description="Please refresh or try again in a moment."
					/>
				)
			) : videos.length === 0 ? (
				<EmptyState
					icon={<VideoCameraIcon size={40} />}
					title="No videos uploaded yet"
					description="Use the Create button in the top bar to upload your first video."
				/>
			) : (
				<div className="surface-hover overflow-x-auto rounded-[4px] border border-[var(--border)] bg-[var(--card)] p-6">
					<div className="mb-5 flex flex-wrap items-center justify-between gap-3" role="group" aria-label="Filter and sort creator videos">
						<span className="text-xs font-medium text-[var(--muted-foreground)]">Filter &amp; sort</span>
						<div className="flex items-center gap-1 rounded-[3px] border border-[var(--border)] bg-[var(--background)] p-1">
							{([
								['latest', 'Latest'],
								['most-viewed', 'Most Viewed'],
								['trending', 'Trending'],
							] as const).map(([value, label]) => (
								<button
									key={value}
									type="button"
									aria-pressed={sortBy === value}
									onClick={() => {
										setSortBy(value);
										if (value === 'trending') {
											setTrendingReferenceTime(Date.now());
										}
									}}
									className={cn(
										'rounded-[3px] px-3 py-1.5 text-xs font-medium transition-colors duration-200',
										sortBy === value
											? 'bg-[var(--video-card-hover)] text-[var(--foreground)]'
											: 'text-[var(--muted-foreground)] hover:bg-[var(--video-card-hover)] hover:text-[var(--foreground)]',
									)}
								>
									{label}
								</button>
							))}
						</div>
					</div>
			<table className="w-full min-w-[760px] text-left text-sm">
				<thead className="border-b border-[var(--border)] bg-[var(--muted)]/50 text-xs uppercase text-[var(--muted-foreground)]">
					<tr>
						<th className="px-4 py-3 font-semibold">Video</th>
						<th className="px-4 py-3 font-semibold">Visibility</th>
						<th className="px-4 py-3 font-semibold">Upload Date</th>
						<th className="px-4 py-3 font-semibold">Views</th>
						<th className="px-4 py-3 font-semibold">Likes</th>
						<th className="px-4 py-3 font-semibold">Comments</th>
						<th className="px-4 py-3 text-right font-semibold">Actions</th>
					</tr>
				</thead>
				<tbody className="divide-y divide-[var(--border)]">
					{sortedVideos.map((video) => (
						<tr key={video._id} className="table-row-highlight hover:bg-[var(--surface-hover)]">
							<td className="px-4 py-3">
								<PrefetchLink
									to={`/watch/${video._id}`}
									className="flex items-center gap-3 font-medium text-[var(--foreground)] hover:text-foreground"
								>
									<img
										src={video.thumbnail}
										alt={video.title}
										className="h-11 w-20 shrink-0 rounded-[4px] bg-[var(--muted)] object-cover"
									/>
									<div className="min-w-0">
										<p className="line-clamp-1 text-[15px] leading-snug font-medium">{video.title}</p>
										{video.description ? (
											<p className="line-clamp-1 text-xs text-[var(--muted-foreground)]">
												{video.description}
											</p>
										) : null}
									</div>
								</PrefetchLink>
							</td>
							<td className="px-4 py-3">
								<span
									className={cn(
										'inline-flex items-center gap-1 rounded-[3px] px-2.5 py-0.5 text-xs font-medium',
										video.isPublished
											? 'bg-[var(--success)]/15 text-[var(--success)]'
											: 'bg-[var(--muted)] text-[var(--muted-foreground)]',
									)}
								>
									{video.isPublished ? (
										<EyeIcon size={14} />
									) : (
										<EyeSlashIcon size={14} />
									)}
									<span>{video.isPublished ? 'Public' : 'Private'}</span>
								</span>
							</td>
			<td className="tabular-numerics px-4 py-3 text-[var(--muted-foreground)]">
								{formatUploadTime(video.createdAt)}
							</td>
			<td className="tabular-numerics px-4 py-3 text-[var(--muted-foreground)]">
								{formatViews(video.views)}
							</td>
			<td className="tabular-numerics px-4 py-3 text-[var(--muted-foreground)]">
								{video.likeCount}
							</td>
			<td className="tabular-numerics px-4 py-3 text-[var(--muted-foreground)]">
								{video.commentCount}
							</td>
							<td className="px-4 py-3 text-right">
								<div className="inline-flex items-center gap-1.5">
									<Button
										type="button"
										variant="outline"
										size="sm"
										onClick={() => onEdit(video)}
										className="gap-1.5"
									>
										<PencilSimpleIcon size={14} />
										<span>Edit</span>
									</Button>
									<Button
										type="button"
										variant="ghost"
										size="sm"
										onClick={() => onDelete(video)}
										aria-label={`Delete ${video.title}`}
										className="gap-1.5 text-[var(--destructive)] hover:bg-[var(--destructive)]/10 hover:text-[var(--destructive)]"
									>
										<TrashIcon size={14} />
										<span>Delete</span>
									</Button>
								</div>
							</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
			)}
		</LoadingTransition>
	);
}
