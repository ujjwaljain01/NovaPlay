import { Link } from 'react-router-dom';
import { TrashIcon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { formatDuration } from '@/lib/format-duration';
import type { PlaylistVideoStub } from '../types/playlist.schemas';

interface PlaylistVideoRowProps {
	_id: PlaylistVideoStub['_id'];
	title: PlaylistVideoStub['title'];
	thumbnail: PlaylistVideoStub['thumbnail'];
	duration: PlaylistVideoStub['duration'];
	ownerName?: string;
	isRemoving?: boolean;
	onRemove?: (videoId: string) => void;
}

export function PlaylistVideoRow({
	_id,
	title,
	thumbnail,
	duration,
	ownerName,
	isRemoving = false,
	onRemove,
}: PlaylistVideoRowProps) {
	return (
		<div className="group surface-hover flex items-center gap-3 rounded-[3px] border border-[var(--border)] bg-[var(--card)] p-2.5">
			<Link
				to={`/watch/${_id}`}
				className="video-thumbnail relative aspect-video w-36 shrink-0 overflow-hidden rounded-[4px] bg-[var(--muted)]"
			>
				<img
					src={thumbnail}
					alt={title}
					className="h-full w-full object-cover"
					loading="lazy"
				/>
				<span className="video-duration absolute right-1 bottom-1 z-[2] rounded-[2px] bg-[var(--background)]/85 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--foreground)]">
					{formatDuration(duration)}
				</span>
			</Link>

			<div className="min-w-0 flex-1">
				<Link
					to={`/watch/${_id}`}
					className="card-title text-[var(--foreground)] transition-colors hover:text-[var(--foreground)]"
				>
					{title}
				</Link>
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
		</div>
	);
}
