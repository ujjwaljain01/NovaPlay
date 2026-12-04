import { PrefetchLink } from '@/components/common/PrefetchLink';
import { formatUploadTime } from '@/lib/format-upload-time';
import { getAvatarSrc } from '@/lib/media-fallback';
import type { TweetOwner } from '../types/tweet.types';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { DotsThreeVerticalIcon } from '@/components/icons';
import { Button } from '@/components/ui/button';

interface Props {
	owner?: TweetOwner;
	createdAt: string;
}

export function TweetHeader({ owner, createdAt }: Props) {
	const fullName = owner?.fullName || 'Nova User';
	const username = owner?.username || 'user';
	const avatar = getAvatarSrc(owner?.avatar);
	const initials = fullName
		.split(' ')
		.map((n) => n[0])
		.join('')
		.slice(0, 2)
		.toUpperCase();

	return (
		<div className="mb-3.5 flex items-start justify-between gap-3">
			<PrefetchLink
				to={`/channel/${username}`}
				onClick={(e) => e.stopPropagation()}
				className="group flex min-w-0 items-start gap-3"
			>
				<Avatar className="h-9 w-9 shrink-0 ring-1 ring-border/50">
					<AvatarImage src={avatar} alt={fullName} />
					<AvatarFallback className="bg-muted/40 text-xs font-semibold text-foreground">
						{initials}
					</AvatarFallback>
				</Avatar>

				<div className="min-w-0 flex-1">
					<p className="truncate text-[15px] leading-snug font-medium text-foreground">
						{fullName}
					</p>
					<p className="metadata-text truncate">
						@{username}
					</p>
				</div>
			</PrefetchLink>

			<div className="flex items-center gap-1.5 shrink-0 text-muted-foreground">
				<span className="timestamp-text tabular-numerics">
					{formatUploadTime(createdAt)}
				</span>
				<Button
					type="button"
					size="icon"
					variant="ghost"
					aria-label="Tweet options"
					onClick={(e) => e.stopPropagation()}
					className="h-7 w-7 rounded-[3px]"
				>
					<DotsThreeVerticalIcon size={18} />
				</Button>
			</div>
		</div>
	);
}
