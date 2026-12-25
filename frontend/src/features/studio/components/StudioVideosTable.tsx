import { useMemo, useState } from 'react';
import { PrefetchLink } from '@/components/common/PrefetchLink';
import { SwipeActionRow, type SwipeActionItem } from '@/components/motion';
import {
	ArrowClockwiseIcon,
	CaretDownIcon,
	ChatCircleIcon,
	CheckCircleIcon,
	EyeIcon,
	EyeSlashIcon,
	HeartIcon,
	PencilSimpleIcon,
	TrashIcon,
	VideoCameraIcon,
	WarningCircleIcon,
	XIcon,
} from '@/components/icons';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingTransition } from '@/components/common/LoadingTransition';
import { LogoLoader } from '@/components/common/LogoLoader';
import { QueryErrorState } from '@/components/common/QueryErrorState';
import { Button } from '@/components/ui/button';
import {
	MenuModal,
	MenuModalContent,
	MenuModalGroup,
	MenuModalLabel,
	MenuModalRadioGroup,
	MenuModalRadioItem,
	MenuModalSeparator,
	MenuModalTrigger,
} from '@/components/ui/menu-modal';
import { formatDuration } from '@/lib/format-duration';
import { formatUploadTime } from '@/lib/format-upload-time';
import { formatViews } from '@/lib/format-views';
import { DEFAULT_THUMBNAIL_URL, getThumbnailSrc } from '@/lib/media-fallback';
import { cn } from '@/lib/utils';
import type { StudioVideo } from '../types/studio.schemas';
import {
	filterAndSortStudioVideos,
	getStudioVideoStatusFilterLabel,
	STUDIO_VIDEO_SORT_OPTIONS,
	STUDIO_VIDEO_STATUS_OPTIONS,
	STUDIO_VIDEO_VISIBILITY_OPTIONS,
	type StudioVideoSort,
	type StudioVideoStatusFilter,
	type StudioVideoVisibilityFilter,
} from '../utils/studio-videos.utils';
import { StudioTableSkeleton } from './StudioSkeletons';

interface StudioVideosTableProps {
	videos: StudioVideo[];
	isLoading: boolean;
	isError: boolean;
	isRetrying?: boolean;
	retryingVideoId?: string | null;
	onRetry?: () => void;
	onRetryTranscode?: (video: StudioVideo) => void;
	onEdit: (video: StudioVideo) => void;
	onDelete: (video: StudioVideo) => void;
}

function StudioVideoStatusBadge({ video }: { video: StudioVideo }) {
	const status = video.status;
	const progress = Math.min(100, Math.max(0, video.processing?.progress ?? 0));

	if (status === 'QUEUED') {
		return (
			<span className="inline-flex items-center gap-1.5 rounded-[3px] bg-[var(--info)]/15 px-2.5 py-0.5 text-xs font-medium text-[var(--info)]">
				<LogoLoader size="xs" inline />
				<span>Queued</span>
			</span>
		);
	}

	if (status === 'PROCESSING') {
		return (
			<div className="flex flex-col items-start gap-0.5 sm:items-end">
				<span className="inline-flex items-center gap-1.5 rounded-[3px] bg-[var(--info)]/15 px-2.5 py-0.5 text-xs font-medium text-[var(--info)]">
					<LogoLoader size="xs" inline />
					<span className="tabular-numerics">Processing ({progress}%)</span>
				</span>
				{video.source?.isWebPlayable ? (
					<p className="text-[11px] text-[var(--muted-foreground)]">
						Raw MP4 active
					</p>
				) : null}
			</div>
		);
	}

	if (status === 'FAILED') {
		return (
			<div className="flex flex-col items-start gap-0.5 sm:items-end">
				<span
					title={video.processing?.error ?? 'Transcoding failed'}
					className="inline-flex items-center gap-1 rounded-[3px] bg-[var(--destructive)]/15 px-2.5 py-0.5 text-xs font-medium text-[var(--destructive)]"
				>
					<WarningCircleIcon size={14} aria-hidden="true" />
					<span>Failed</span>
				</span>
				{video.processing?.error ? (
					<p className="max-w-[180px] truncate text-[11px] text-[var(--destructive)]">
						{video.processing.error}
					</p>
				) : null}
			</div>
		);
	}

	if (status === 'UPLOADING') {
		return (
			<span className="inline-flex items-center gap-1 rounded-[3px] bg-[var(--muted)] px-2.5 py-0.5 text-xs font-medium text-[var(--muted-foreground)]">
				<span>Uploading</span>
			</span>
		);
	}

	return (
		<span className="inline-flex items-center gap-1 rounded-[3px] bg-[var(--success)]/15 px-2.5 py-0.5 text-xs font-medium text-[var(--success)]">
			<CheckCircleIcon size={14} aria-hidden="true" />
			<span>Ready</span>
		</span>
	);
}

function StudioVideoVisibilityBadge({ isPublished }: { isPublished: boolean }) {
	return (
		<span
			className={cn(
				'inline-flex items-center gap-1 rounded-[3px] px-2.5 py-0.5 text-xs font-medium',
				isPublished
					? 'bg-[var(--success)]/15 text-[var(--success)]'
					: 'bg-[var(--muted)] text-[var(--muted-foreground)]',
			)}
		>
			{isPublished ? (
				<EyeIcon size={14} aria-hidden="true" />
			) : (
				<EyeSlashIcon size={14} aria-hidden="true" />
			)}
			<span>{isPublished ? 'Public' : 'Private'}</span>
		</span>
	);
}

export function StudioVideosTable({
	videos,
	isLoading,
	isError,
	isRetrying = false,
	retryingVideoId = null,
	onRetry,
	onRetryTranscode,
	onEdit,
	onDelete,
}: StudioVideosTableProps) {
	const [sortBy, setSortBy] = useState<StudioVideoSort>('latest');
	const [visibilityFilter, setVisibilityFilter] =
		useState<StudioVideoVisibilityFilter>('all');
	const [statusFilter, setStatusFilter] =
		useState<StudioVideoStatusFilter>('all');
	const [trendingReferenceTime, setTrendingReferenceTime] = useState<number>();
	const [openSwipeId, setOpenSwipeId] = useState<string | null>(null);
	const [peekConsumed, setPeekConsumed] = useState(false);

	const hasActiveFilters =
		visibilityFilter !== 'all' || statusFilter !== 'all';
	const statusFilterLabel = getStudioVideoStatusFilterLabel(statusFilter);

	const filteredVideos = useMemo(
		() =>
			filterAndSortStudioVideos(videos, {
				visibility: visibilityFilter,
				status: statusFilter,
				sortBy,
				trendingReferenceTime,
			}),
		[videos, visibilityFilter, statusFilter, sortBy, trendingReferenceTime],
	);

	const resetFilters = () => {
		setVisibilityFilter('all');
		setStatusFilter('all');
		setOpenSwipeId(null);
	};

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
				<div className="space-y-4">
					<div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
						<div className="flex flex-wrap items-center gap-2">
							<div
								role="group"
								aria-label="Filter videos by visibility"
								className="inline-flex rounded-[3px] border border-[var(--border)] bg-[var(--card)] p-0.5"
							>
								{STUDIO_VIDEO_VISIBILITY_OPTIONS.map((option) => {
									const isSelected = visibilityFilter === option.value;
									return (
										<button
											key={option.value}
											type="button"
											aria-pressed={isSelected}
											onClick={() => {
												setVisibilityFilter(option.value);
												setOpenSwipeId(null);
											}}
											className={cn(
												'min-h-11 cursor-pointer rounded-[2px] px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] sm:min-h-8',
												isSelected
													? 'bg-[var(--secondary)] text-[var(--foreground)]'
													: 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]',
											)}
										>
											{option.label}
										</button>
									);
								})}
							</div>

							<MenuModal>
								<MenuModalTrigger
									render={
										<Button
											type="button"
											variant="outline"
											size="sm"
											aria-label={`Processing status: ${statusFilterLabel}`}
											className={cn(
												'min-h-11 w-fit gap-2 rounded-[3px] border-[var(--border)] bg-[var(--card)] px-3 text-xs font-medium hover:bg-[var(--secondary)] sm:min-h-9',
												statusFilter !== 'all'
													? 'text-[var(--foreground)]'
													: 'text-[var(--muted-foreground)]',
											)}
										/>
									}
								>
									<span>{statusFilterLabel}</span>
									<CaretDownIcon
										size={14}
										className="text-[var(--muted-foreground)]"
										aria-hidden="true"
									/>
								</MenuModalTrigger>
								<MenuModalContent
									align="start"
									sideOffset={6}
									aria-label="Processing status options"
									className="w-44"
								>
									<MenuModalGroup>
										<MenuModalLabel>Status</MenuModalLabel>
									</MenuModalGroup>
									<MenuModalSeparator />
									<MenuModalRadioGroup
										value={statusFilter}
										onValueChange={(value) => {
											setStatusFilter(value as StudioVideoStatusFilter);
											setOpenSwipeId(null);
										}}
									>
										{STUDIO_VIDEO_STATUS_OPTIONS.map((option) => (
											<MenuModalRadioItem
												key={option.value}
												value={option.value}
												className="text-xs"
											>
												{option.label}
											</MenuModalRadioItem>
										))}
									</MenuModalRadioGroup>
								</MenuModalContent>
							</MenuModal>
						</div>

						<div
							role="group"
							aria-label="Sort creator videos"
							className="inline-flex w-fit rounded-[3px] border border-[var(--border)] bg-[var(--card)] p-0.5"
						>
							{STUDIO_VIDEO_SORT_OPTIONS.map((option) => {
								const isSelected = sortBy === option.value;
								return (
									<button
										key={option.value}
										type="button"
										aria-pressed={isSelected}
										onClick={() => {
											setSortBy(option.value);
											setOpenSwipeId(null);
											if (option.value === 'trending') {
												setTrendingReferenceTime(Date.now());
											}
										}}
										className={cn(
											'min-h-11 cursor-pointer rounded-[2px] px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] sm:min-h-8',
											isSelected
												? 'bg-[var(--secondary)] text-[var(--foreground)]'
												: 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]',
										)}
									>
										{option.label}
									</button>
								);
							})}
						</div>
					</div>

					{filteredVideos.length === 0 ? (
						<EmptyState
							icon={<VideoCameraIcon size={40} aria-hidden="true" />}
							title="No videos match these filters"
							description="Try changing visibility or status filters to see more videos."
							action={
								<Button
									type="button"
									variant="outline"
									size="sm"
									onClick={resetFilters}
									className="min-h-11 gap-1.5 rounded-[3px] sm:min-h-9"
								>
									<XIcon size={14} aria-hidden="true" />
									<span>Reset filters</span>
								</Button>
							}
						/>
					) : (
						<div className="space-y-2.5">
							<div className="flex flex-wrap items-center justify-between gap-2">
								<p className="text-xs text-[var(--muted-foreground)]">
									Swipe left on a video to reveal actions.
								</p>
								{hasActiveFilters ? (
									<div className="flex items-center gap-3 text-xs">
										<span className="tabular-numerics text-[var(--muted-foreground)]">
											Showing {filteredVideos.length} of {videos.length}
										</span>
										<button
											type="button"
											onClick={resetFilters}
											className="inline-flex cursor-pointer items-center gap-1 rounded-[2px] font-medium text-[var(--foreground)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
										>
											<XIcon size={14} aria-hidden="true" />
											<span>Reset filters</span>
										</button>
									</div>
								) : null}
							</div>

							<ul className="space-y-3" aria-label="Your videos">
								{filteredVideos.map((video, index) => {
									const thumbnailSrc = getThumbnailSrc(video.thumbnailUrl);
									const isRetryPending = retryingVideoId === video._id;
									const canRetry =
										video.status === 'FAILED' && Boolean(onRetryTranscode);
									const swipeActions: SwipeActionItem[] = [
										...(canRetry
											? [
													{
														id: 'retry',
														label: isRetryPending ? 'Retrying' : 'Retry',
														icon: (
															<ArrowClockwiseIcon
																size={18}
																aria-hidden="true"
															/>
														),
														variant: 'default' as const,
														disabled: isRetryPending,
														ariaLabel: `Retry ${video.title}`,
														onClick: () => onRetryTranscode?.(video),
													},
												]
											: []),
										{
											id: 'edit',
											label: 'Edit',
											icon: (
												<PencilSimpleIcon size={18} aria-hidden="true" />
											),
											variant: 'primary',
											ariaLabel: `Edit ${video.title}`,
											onClick: () => {
												setOpenSwipeId(null);
												setPeekConsumed(true);
												onEdit(video);
											},
										},
										{
											id: 'delete',
											label: 'Delete',
											icon: <TrashIcon size={18} aria-hidden="true" />,
											variant: 'destructive',
											ariaLabel: `Delete ${video.title}`,
											onClick: () => onDelete(video),
										},
									];

									return (
										<li key={video._id} className="list-none">
											<SwipeActionRow
												actions={swipeActions}
												actionWidth={canRetry ? 72 : 78}
												isOpen={openSwipeId === video._id}
												onOpenChange={(open) => {
													if (open) setPeekConsumed(true);
													setOpenSwipeId((current) =>
														open
															? video._id
															: current === video._id
																? null
																: current,
													);
												}}
												playPeekHint={index === 0 && !peekConsumed}
												onPeekComplete={() => setPeekConsumed(true)}
												actionsAriaLabel={`Actions for ${video.title}`}
											>
												<article className="flex items-start gap-3 rounded-[3px] border border-[var(--border)] bg-[var(--card)] p-3 sm:items-center sm:gap-4 sm:p-4">
													<PrefetchLink
														to={`/watch/${video._id}`}
														draggable={false}
														className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-[4px] border border-[var(--border)]/60 bg-[var(--muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] sm:w-36"
													>
														<img
															src={thumbnailSrc}
															alt={video.title}
															draggable={false}
															onError={(e) => {
																if (
																	e.currentTarget.src !== DEFAULT_THUMBNAIL_URL
																) {
																	e.currentTarget.src = DEFAULT_THUMBNAIL_URL;
																}
															}}
															className="h-full w-full object-cover"
															loading="lazy"
														/>
														{video.duration > 0 ? (
															<span className="tabular-numerics absolute right-1 bottom-1 rounded-[2px] bg-[var(--background)]/85 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--foreground)]">
																{formatDuration(video.duration)}
															</span>
														) : null}
													</PrefetchLink>

													<div className="min-w-0 flex-1 space-y-1.5">
														<PrefetchLink
															to={`/watch/${video._id}`}
															draggable={false}
															className="block line-clamp-2 rounded-[2px] text-[15px] font-medium leading-snug text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] sm:line-clamp-1"
														>
															{video.title}
														</PrefetchLink>

														{video.description ? (
															<div className="hidden sm:block">
																<p className="line-clamp-2 break-words text-xs leading-relaxed text-[var(--muted-foreground)]">
																	{video.description}
																</p>
															</div>
														) : null}

														<div className="flex flex-wrap items-center gap-1.5 sm:hidden">
															<StudioVideoStatusBadge video={video} />
															<StudioVideoVisibilityBadge
																isPublished={video.isPublished}
															/>
														</div>

														<div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--muted-foreground)]">
															<span className="metadata-text tabular-numerics">
																{formatUploadTime(video.createdAt)}
															</span>
															<span className="tabular-numerics">
																{formatViews(video.views)} views
															</span>
															<span className="inline-flex items-center gap-1">
																<HeartIcon size={14} aria-hidden="true" />
																<span className="tabular-numerics">
																	{video.likeCount}
																</span>
															</span>
															<span className="inline-flex items-center gap-1">
																<ChatCircleIcon size={14} aria-hidden="true" />
																<span className="tabular-numerics">
																	{video.commentCount}
																</span>
															</span>
														</div>
													</div>

													<div className="hidden shrink-0 flex-col items-end gap-1.5 sm:flex">
														<StudioVideoStatusBadge video={video} />
														<StudioVideoVisibilityBadge
															isPublished={video.isPublished}
														/>
													</div>
												</article>
											</SwipeActionRow>
										</li>
									);
								})}
							</ul>
						</div>
					)}
				</div>
			)}
		</LoadingTransition>
	);
}

export { StudioVideosTable as StudioVideosManager };
