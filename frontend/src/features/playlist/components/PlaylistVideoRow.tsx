import type { KeyboardEvent, PointerEvent, Ref } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { PrefetchLink } from '@/components/common/PrefetchLink';
import { DotsSixVerticalIcon, TrashIcon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { formatDuration } from '@/lib/format-duration';
import { DEFAULT_THUMBNAIL_URL, getThumbnailSrc } from '@/lib/media-fallback';
import { cn } from '@/lib/utils';
import type { PlaylistVideoStub } from '../types/playlist.schemas';

export interface PlaylistVideoRowProps {
	_id: PlaylistVideoStub['_id'];
	title: PlaylistVideoStub['title'];
	thumbnailUrl?: PlaylistVideoStub['thumbnailUrl'];
	duration: PlaylistVideoStub['duration'];
	ownerName?: string;
	canReorder?: boolean;
	isDragging?: boolean;
	isShivering?: boolean;
	isRemoving?: boolean;
	dragHandleRef?: Ref<HTMLButtonElement>;
	onDragHandlePointerDown?: (event: PointerEvent<HTMLButtonElement>) => void;
	onDragHandleKeyDown?: (event: KeyboardEvent<HTMLButtonElement>) => void;
	onRemove?: (videoId: string) => void;
}

export function PlaylistVideoRow({
	_id,
	title,
	thumbnailUrl,
	duration,
	ownerName,
	canReorder = false,
	isDragging = false,
	isShivering = false,
	isRemoving = false,
	dragHandleRef,
	onDragHandlePointerDown,
	onDragHandleKeyDown,
	onRemove,
}: PlaylistVideoRowProps) {
	const shouldReduceMotion = useReducedMotion();
	const activeShiver = isShivering && !shouldReduceMotion;

	return (
		<motion.div
			animate={
				activeShiver
					? { rotate: [-0.35, 0.35, -0.35], x: [-0.75, 0.75, -0.75] }
					: { rotate: 0, x: 0 }
			}
			transition={
				activeShiver
					? { repeat: Infinity, duration: 0.24, ease: 'easeInOut' }
					: { duration: 0.15, ease: 'easeOut' }
			}
			data-shivering={activeShiver ? 'true' : undefined}
			className={cn(
				'group surface-hover flex items-center gap-2 rounded-[3px] border border-[var(--border)] bg-[var(--card)] p-2.5 transition-colors sm:gap-3',
				isDragging && 'border-transparent bg-[var(--card)] shadow-lg',
			)}
		>
			{canReorder ? (
				<button
					ref={dragHandleRef}
					type="button"
					onPointerDown={onDragHandlePointerDown}
					onKeyDown={onDragHandleKeyDown}
					aria-label={`Reorder ${title}. Use up and down arrow keys to change position.`}
					aria-keyshortcuts="ArrowUp ArrowDown"
					className="inline-flex min-h-11 min-w-11 shrink-0 touch-none select-none cursor-grab items-center justify-center rounded-[3px] text-[var(--muted-foreground)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--card)] active:cursor-grabbing"
				>
					<DotsSixVerticalIcon size={20} aria-hidden="true" />
				</button>
			) : null}

			<PrefetchLink
				to={`/watch/${_id}`}
				draggable={false}
				className="video-thumbnail relative aspect-video w-28 shrink-0 overflow-hidden rounded-[4px] bg-[var(--muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--card)] sm:w-36"
			>
				<img
					src={getThumbnailSrc(thumbnailUrl)}
					alt={title}
					draggable={false}
					onError={(e) => {
						if (e.currentTarget.src !== DEFAULT_THUMBNAIL_URL) {
							e.currentTarget.src = DEFAULT_THUMBNAIL_URL;
						}
					}}
					className="h-full w-full object-cover"
					loading="lazy"
				/>
				<span className="video-duration absolute right-1 bottom-1 z-[2] rounded-[2px] bg-[var(--background)]/85 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--foreground)]">
					{formatDuration(duration)}
				</span>
			</PrefetchLink>

			<div className="min-w-0 flex-1">
				<PrefetchLink
					to={`/watch/${_id}`}
					draggable={false}
					className="card-title rounded-[2px] text-[var(--foreground)] transition-colors hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--card)]"
				>
					{title}
				</PrefetchLink>
				{ownerName ? (
					<p className="mt-1 truncate text-xs text-[var(--muted-foreground)]">
						{ownerName}
					</p>
				) : null}
			</div>

			{onRemove ? (
				<Button
					type="button"
					variant="ghost"
					size="icon-sm"
					disabled={isRemoving}
					onClick={() => onRemove(_id)}
					aria-label={`Remove ${title} from playlist`}
					className="shrink-0 text-[var(--muted-foreground)] hover:text-[var(--destructive)]"
				>
					<TrashIcon size={16} />
				</Button>
			) : null}
		</motion.div>
	);
}
