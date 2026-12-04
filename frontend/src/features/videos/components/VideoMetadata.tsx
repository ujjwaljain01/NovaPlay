import { PrefetchLink } from '@/components/common/PrefetchLink';
import { CheckCircleIcon } from '@/components/icons';
import { formatViews } from '@/lib/format-views';
import { formatUploadTime } from '@/lib/format-upload-time';
import { getAvatarSrc } from '@/lib/media-fallback';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import type { VideoOwner } from '@/types/video.types';

interface VideoMetadataProps {
	id: string;
	title: string;
	owner?: VideoOwner | string;
	views: number;
	createdAt: string;
	className?: string;
}

export function VideoMetadata({
	id,
	title,
	owner,
	views,
	createdAt,
	className,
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
		<div className={cn('flex min-w-0 flex-1 items-start gap-2.5', className)}>
			<PrefetchLink
				to={`/channel/${username}`}
				className="shrink-0 pt-0.5"
				onClick={(e) => e.stopPropagation()}
			>
				<Avatar className="h-9 w-9 ring-1 ring-border/50">
					<AvatarImage src={avatarUrl} alt={fullName} />
					<AvatarFallback className="bg-muted/40 text-[11px] font-semibold text-foreground">
						{initials}
					</AvatarFallback>
				</Avatar>
			</PrefetchLink>

			<div className="min-w-0 flex-1">
				<PrefetchLink
					to={`/watch/${id}`}
					className="card-title text-foreground transition-colors hover:text-foreground/85"
					title={title}
				>
					{title}
				</PrefetchLink>

				<div className="metadata-text mt-1.5 flex items-center gap-1.5 text-[12px]">
					<PrefetchLink
						to={`/channel/${username}`}
						className="truncate transition-colors hover:text-foreground"
						onClick={(e) => e.stopPropagation()}
					>
						{fullName}
					</PrefetchLink>

					{ownerObj?.isVerified && (
						<CheckCircleIcon weight="fill" size={14} className="shrink-0 text-foreground" />
					)}
				</div>

				<p className="tabular-numerics mt-0.5 truncate text-[12px] text-muted-foreground">
					{formatViews(views)} •{' '}
					<span className="timestamp-text text-[12px]">
						{formatUploadTime(createdAt)}
					</span>
				</p>
			</div>
		</div>
	);
}
