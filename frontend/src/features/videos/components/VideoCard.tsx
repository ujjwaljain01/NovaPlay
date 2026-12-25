import { useRef, type KeyboardEvent, type MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import type { VideoCardData } from '@/types/video.types';
import { VideoThumbnail } from './VideoThumbnail';
import { VideoMetadata } from './VideoMetadata';
import { VideoMenu } from './VideoMenu';
import { PrefetchLink } from '@/components/common/PrefetchLink';
import { cn } from '@/lib/utils';
import { formatViews } from '@/lib/format-views';
import { formatUploadTime } from '@/lib/format-upload-time';
import { getThumbnailSrc } from '@/lib/media-fallback';
import {
	isPlainPrimaryNavigationEvent,
	measureElementRect,
	prefersReducedMotion,
	useCardExpandStore,
} from '@/store/card-expand.store';

interface VideoCardProps {
	video: VideoCardData;
	layout?: 'vertical' | 'horizontal';
	variant?: 'default' | 'home';
}

function isInteractiveChild(target: EventTarget | null): boolean {
	return (
		target instanceof Element &&
		Boolean(
			target.closest(
				'a, button, input, textarea, select, [role="button"], [data-no-card-nav]',
			),
		)
	);
}

export function VideoCard({
	video,
	layout = 'vertical',
	variant = 'default',
}: VideoCardProps) {
	const navigate = useNavigate();
	const thumbnailRef = useRef<HTMLAnchorElement>(null);
	const startExpand = useCardExpandStore((s) => s.startExpand);
	const isExpandingSource = useCardExpandStore(
		(s) =>
			s.active?.kind === 'video' &&
			s.active.id === video._id &&
			s.active.phase !== 'settling',
	);
	const targetPath = `/watch/${video._id}`;

	const launchExpand = () => {
		const sourceEl = thumbnailRef.current;
		if (sourceEl && !prefersReducedMotion()) {
			startExpand({
				kind: 'video',
				id: video._id,
				targetPath,
				sourceRect: measureElementRect(sourceEl, 4),
				video: {
					thumbnailUrl: getThumbnailSrc(video.thumbnailUrl),
					title: video.title,
					duration: video.duration,
				},
			});
		}
	};

	const handleLinkNavigate = (event: MouseEvent<HTMLAnchorElement>) => {
		if (!isPlainPrimaryNavigationEvent(event)) return;
		if (prefersReducedMotion()) return;
		event.preventDefault();
		launchExpand();
		navigate(targetPath);
	};

	const handleCardClick = (event: MouseEvent<HTMLElement>) => {
		if (isInteractiveChild(event.target)) return;
		if (!isPlainPrimaryNavigationEvent(event)) return;
		launchExpand();
		navigate(targetPath);
	};

	const handleCardKeyDown = (event: KeyboardEvent<HTMLElement>) => {
		if (isInteractiveChild(event.target)) return;
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			launchExpand();
			navigate(targetPath);
		}
	};

	if (layout === 'horizontal') {
		const ownerObj =
			typeof video.owner === 'object' && video.owner !== null
				? video.owner
				: null;
		const fullName = ownerObj?.fullName || 'Nova Creator';
		const username = ownerObj?.username || 'creator';

		return (
			<article
				onClick={handleCardClick}
				className={cn(
					'group grid cursor-pointer grid-cols-[minmax(0,55fr)_minmax(0,45fr)] items-stretch gap-3 rounded-[4px] border border-border/60 bg-card/50 p-1.5 transition-[background-color,border-color,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:border-[color-mix(in_srgb,var(--border),var(--foreground)_20%)] hover:bg-[var(--video-card-hover)] sm:gap-3.5 sm:p-2',
					isExpandingSource && 'opacity-0',
				)}
			>
				<VideoThumbnail
					ref={thumbnailRef}
					id={video._id}
					title={video.title}
					thumbnailUrl={video.thumbnailUrl}
					duration={video.duration}
					compact
					onNavigate={handleLinkNavigate}
				/>

				<div className="flex min-w-0 flex-col justify-between gap-1.5 py-0.5">
					<div className="flex items-start justify-between gap-1">
						<PrefetchLink
							to={targetPath}
							title={video.title}
							onClick={handleLinkNavigate}
							className="line-clamp-2 min-w-0 flex-1 text-[13px] leading-[1.35] font-medium wrap-break-word text-foreground transition-colors hover:text-foreground/85 sm:text-[14px]"
						>
							{video.title}
						</PrefetchLink>

						<VideoMenu
							videoId={video._id}
							title={video.title}
							thumbnail={video.thumbnailUrl ?? ''}
							duration={video.duration}
							ownerName={fullName}
							triggerClassName="-mr-1 -mt-0.5 h-7 w-7 shrink-0"
						/>
					</div>

					<div className="min-w-0 space-y-0.5">
						<PrefetchLink
							to={`/channel/${username}`}
							onClick={(e) => e.stopPropagation()}
							className="block truncate text-[12px] font-medium text-muted-foreground transition-colors hover:text-foreground"
						>
							{fullName}
						</PrefetchLink>
						<p className="tabular-numerics truncate text-[12px] leading-snug text-muted-foreground">
							{formatViews(video.views)}{' '}
							<span aria-hidden="true">•</span>{' '}
							<span className="timestamp-text text-[11px]">
								{formatUploadTime(video.createdAt)}
							</span>
						</p>
					</div>
				</div>
			</article>
		);
	}

	return (
		<article
			onClick={handleCardClick}
			onKeyDown={handleCardKeyDown}
			className={cn(
				'video-card group flex cursor-pointer flex-col rounded-[4px] border p-2.5 transition-[background-color,border-color,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-[var(--video-card-hover)]',
				variant === 'home'
					? 'border-border/65 bg-card/55 hover:border-[color-mix(in_srgb,var(--border),var(--foreground)_20%)]'
					: 'border-transparent hover:border-[color-mix(in_srgb,var(--border),var(--foreground)_18%)]',
				isExpandingSource && 'pointer-events-none opacity-0',
			)}
		>
			<VideoThumbnail
				ref={thumbnailRef}
				id={video._id}
				title={video.title}
				thumbnailUrl={video.thumbnailUrl}
				duration={video.duration}
				onNavigate={handleLinkNavigate}
			/>

			<div className="mt-3 flex items-start justify-between gap-1.5">
				<VideoMetadata
					id={video._id}
					title={video.title}
					owner={video.owner}
					views={video.views}
					createdAt={video.createdAt}
					onNavigate={handleLinkNavigate}
				/>

				<VideoMenu
					videoId={video._id}
					title={video.title}
					thumbnail={video.thumbnailUrl ?? ''}
					duration={video.duration}
					ownerName={
						typeof video.owner === 'object' && video.owner !== null
							? video.owner.fullName
							: undefined
					}
					triggerClassName="-mr-1 -mt-0.5 shrink-0"
				/>
			</div>
		</article>
	);
}
