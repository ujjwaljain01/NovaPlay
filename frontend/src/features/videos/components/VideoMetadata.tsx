import { Link } from 'react-router-dom';
import { CheckCircleIcon } from '@/components/icons';
import { formatViews } from '@/lib/format-views';
import { formatUploadTime } from '@/lib/format-upload-time';
import { getAvatarSrc } from '@/lib/media-fallback';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import type { VideoOwner } from '@/types/video.types';

interface VideoMetadataProps {
	id: string;
	title: string;
	owner?: VideoOwner | string;
	views: number;
	createdAt: string;
}

export function VideoMetadata({
	id,
	title,
	owner,
	views,
	createdAt,
}: VideoMetadataProps) {
	const ownerObj = typeof owner === 'object' && owner !== null ? owner : null;
	const fullName = ownerObj?.fullName || 'Nova Creator';
	const username = ownerObj?.username || 'creator';
	const avatarUrl = getAvatarSrc(ownerObj?.avatar);
	const initials = fullName
		.split(' ')
		.map((n) => n[0])
		.join('')
		.slice(0, 2)
		.toUpperCase();

	return (
		<div className="mt-3 flex gap-3">
			<Link
				to={`/channel/${username}`}
				className="group shrink-0"
				onClick={(e) => e.stopPropagation()}
			>
				<Avatar className="h-9 w-9 ring-1 ring-border/50">
					<AvatarImage src={avatarUrl} alt={fullName} />
					<AvatarFallback className="bg-muted/40 text-[11px] font-semibold text-foreground">
						{initials}
					</AvatarFallback>
				</Avatar>
			</Link>

			<div className="min-w-0 flex-1">
				<Link
					to={`/watch/${id}`}
					className="card-title text-foreground transition-colors"
					title={title}
				>
					{title}
				</Link>

				<div className="metadata-text mt-1 flex items-center gap-1.5">
					<Link
						to={`/channel/${username}`}
						className="truncate transition-colors hover:text-foreground"
						onClick={(e) => e.stopPropagation()}
					>
						{fullName}
					</Link>

					{ownerObj?.isVerified && (
						<CheckCircleIcon weight="fill" size={14} className="text-foreground shrink-0" />
					)}
				</div>

				<p className="tabular-numerics mt-0.5 text-[13px] text-muted-foreground">
					{formatViews(views)} •{' '}
					<span className="timestamp-text">
						{formatUploadTime(createdAt)}
					</span>
				</p>
			</div>
		</div>
	);
}
