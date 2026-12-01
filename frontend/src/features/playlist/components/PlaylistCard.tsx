import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { PencilSimpleIcon, PlaylistIcon, TrashIcon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import type { Playlist } from '../types/playlist.schemas';

interface PlaylistCardProps {
	_id: Playlist['_id'];
	name: Playlist['name'];
	description: Playlist['description'];
	totalVideos: Playlist['totalVideos'];
	firstVideoThumbnail?: Playlist['firstVideoThumbnail'];
	isSystem?: boolean;
	onEdit?: () => void;
	onDelete?: () => void;
}

export function PlaylistCard({
	_id,
	name,
	description,
	totalVideos,
	firstVideoThumbnail,
	isSystem = false,
	onEdit,
	onDelete,
}: PlaylistCardProps) {
	const shouldReduceMotion = useReducedMotion();
	const detailHref = isSystem ? '/playlists/watch-later' : `/playlists/${_id}`;

	return (
		<motion.article
			whileHover={
				shouldReduceMotion
					? undefined
					: {
							backgroundColor: 'var(--video-card-hover)',
							borderColor: 'color-mix(in srgb, var(--border), var(--foreground) 18%)',
						}
			}
			transition={{ duration: shouldReduceMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
			className="playlist-card group flex flex-col overflow-hidden bg-[var(--card)] surface-hover"
		>
			<Link
				to={detailHref}
				className="relative aspect-video w-full overflow-hidden bg-[var(--muted)]"
			>
				{firstVideoThumbnail ? (
					<img
						src={firstVideoThumbnail}
						alt={name}
						className="h-full w-full object-cover"
						loading="lazy"
					/>
				) : (
					<div className="flex h-full w-full items-center justify-center text-[var(--muted-foreground)]">
						<PlaylistIcon size={40} />
					</div>
				)}
				<div className="duration-badge absolute right-2 bottom-2 flex items-center gap-1 rounded-[2px] bg-[var(--background)]/85 px-2 py-0.5 text-xs font-semibold text-[var(--foreground)]">
					<PlaylistIcon size={14} />
					<span>
						{totalVideos} {totalVideos === 1 ? 'video' : 'videos'}
					</span>
				</div>
			</Link>

			<div className="flex flex-1 items-start justify-between gap-2 p-3.5">
				<Link to={detailHref} className="min-w-0 flex-1 space-y-1">
					<h3 className="card-title text-[var(--foreground)]">
						{name}
					</h3>
					<p className="line-clamp-2 text-xs text-[var(--muted-foreground)]">
						{description}
					</p>
				</Link>

				{!isSystem && (onEdit || onDelete) ? (
					<div className="flex shrink-0 items-center gap-1">
						{onEdit ? (
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								onClick={onEdit}
								aria-label={`Edit ${name}`}
								className="text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
							>
								<PencilSimpleIcon size={14} />
							</Button>
						) : null}
						{onDelete ? (
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								onClick={onDelete}
								aria-label={`Delete ${name}`}
								className="text-[var(--muted-foreground)] hover:text-[var(--destructive)]"
							>
								<TrashIcon size={14} />
							</Button>
						) : null}
					</div>
				) : null}
			</div>
		</motion.article>
	);
}
