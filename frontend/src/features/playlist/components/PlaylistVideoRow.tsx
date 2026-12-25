import type { KeyboardEvent, PointerEvent, Ref } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { PrefetchLink } from '@/components/common/PrefetchLink';
import { DotsSixVerticalIcon } from '@/components/icons';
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
	isPressed?: boolean;
	isDragging?: boolean;
	isAnyDragging?: boolean;
	isShivering?: boolean;
	dragHandleRef?: Ref<HTMLButtonElement>;
	onDragHandlePointerDown?: (event: PointerEvent<HTMLButtonElement>) => void;
	onDragHandleKeyDown?: (event: KeyboardEvent<HTMLButtonElement>) => void;
}

export function PlaylistVideoRow({
	_id,
	title,
	thumbnailUrl,
	duration,
	ownerName,
	canReorder = false,
	isPressed = false,
	isDragging = false,
	isAnyDragging = false,
	isShivering = false,
	dragHandleRef,
	onDragHandlePointerDown,
	onDragHandleKeyDown,
}: PlaylistVideoRowProps) {
	const shouldReduceMotion = useReducedMotion();
	const isLifted = isDragging || isPressed;
	const isReceded = isAnyDragging && !isLifted;
	const activeShiver = isShivering && !isLifted && !shouldReduceMotion;

	const animateState = shouldReduceMotion
		? { scale: 1, y: 0, rotate: 0, x: 0, opacity: isReceded ? 0.86 : 1 }
		: isDragging
			? { scale: 1.024, y: -2, rotate: 0, x: 0, opacity: 1 }
			: isPressed
				? { scale: 1.012, y: -1, rotate: 0, x: 0, opacity: 1 }
				: activeShiver
					? {
							scale: 1,
							y: 0,
							rotate: [-0.35, 0.35, -0.35],
							x: [-0.75, 0.75, -0.75],
							opacity: isReceded ? 0.86 : 1,
						}
					: { scale: 1, y: 0, rotate: 0, x: 0, opacity: isReceded ? 0.86 : 1 };

	const transition = shouldReduceMotion
		? { duration: 0.12, ease: 'easeOut' as const }
		: isDragging
			? {
					scale: {
						type: 'spring' as const,
						stiffness: 480,
						damping: 32,
						mass: 0.72,
					},
					y: {
						type: 'spring' as const,
						stiffness: 480,
						damping: 32,
						mass: 0.72,
					},
					rotate: { duration: 0.12, ease: 'easeOut' as const },
					x: { duration: 0.12, ease: 'easeOut' as const },
					opacity: { duration: 0.12, ease: 'easeOut' as const },
				}
			: isPressed
				? {
						scale: {
							type: 'spring' as const,
							stiffness: 560,
							damping: 34,
							mass: 0.6,
						},
						y: {
							type: 'spring' as const,
							stiffness: 560,
							damping: 34,
							mass: 0.6,
						},
						rotate: { duration: 0.12, ease: 'easeOut' as const },
						x: { duration: 0.12, ease: 'easeOut' as const },
						opacity: { duration: 0.12, ease: 'easeOut' as const },
					}
				: activeShiver
					? {
							rotate: {
								repeat: Infinity,
								duration: 0.24,
								ease: 'easeInOut' as const,
							},
							x: {
								repeat: Infinity,
								duration: 0.24,
								ease: 'easeInOut' as const,
							},
							scale: {
								type: 'spring' as const,
								stiffness: 440,
								damping: 32,
								mass: 0.7,
							},
							y: {
								type: 'spring' as const,
								stiffness: 440,
								damping: 32,
								mass: 0.7,
							},
							opacity: { duration: 0.16, ease: 'easeOut' as const },
						}
					: {
							scale: {
								type: 'spring' as const,
								stiffness: 420,
								damping: 30,
								mass: 0.72,
							},
							y: {
								type: 'spring' as const,
								stiffness: 420,
								damping: 30,
								mass: 0.72,
							},
							rotate: { duration: 0.14, ease: 'easeOut' as const },
							x: { duration: 0.14, ease: 'easeOut' as const },
							opacity: { duration: 0.16, ease: 'easeOut' as const },
						};

	return (
		<motion.div
			animate={animateState}
			transition={transition}
			style={{
				willChange: isLifted || activeShiver ? 'transform, box-shadow' : 'auto',
			}}
			data-pressed={isPressed ? 'true' : undefined}
			data-dragging={isDragging ? 'true' : undefined}
			data-shivering={activeShiver ? 'true' : undefined}
			className={cn(
				'group playlist-row-lift flex items-center gap-2 rounded-[3px] border border-[var(--border)] bg-[var(--card)] p-2.5 sm:gap-3',
				!isLifted && 'surface-hover',
				isDragging && 'cursor-grabbing select-none',
			)}
		>
			{canReorder ? (
				<button
					ref={dragHandleRef}
					type="button"
					data-drag-handle="true"
					data-no-swipe="true"
					onPointerDown={onDragHandlePointerDown}
					onKeyDown={onDragHandleKeyDown}
					aria-label={`Reorder ${title}. Use up and down arrow keys to change position.`}
					aria-keyshortcuts="ArrowUp ArrowDown"
					className={cn(
						'inline-flex min-h-11 min-w-11 shrink-0 touch-none select-none cursor-grab items-center justify-center rounded-[3px] text-[var(--muted-foreground)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--card)] active:cursor-grabbing',
						isLifted &&
							'cursor-grabbing bg-[var(--accent)] text-[var(--foreground)]',
					)}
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
		</motion.div>
	);
}
