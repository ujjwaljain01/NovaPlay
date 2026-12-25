import { PrefetchLink } from '@/components/common/PrefetchLink';
import {
	CheckIcon,
	UserPlusIcon,
	EyeIcon,
	CalendarBlankIcon,
} from '@/components/icons';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { ExpandableDescription } from '@/components/common/ExpandableDescription';
import { formatViews } from '@/lib/format-views';
import { formatUploadTime } from '@/lib/format-upload-time';
import { getAvatarSrc } from '@/lib/media-fallback';
import type { EnrichedVideoOwner } from '../../types/video.schemas';

export interface CreatorDescriptionSectionProps {
	owner: EnrichedVideoOwner | null;
	views: number;
	createdAt: string;
	description: string;
	isSubscribed: boolean;
	isOwnChannel: boolean;
	isSubscribing?: boolean;
	onSubscribe: () => void;
}

export function CreatorDescriptionSection({
	owner,
	views,
	createdAt,
	description,
	isSubscribed,
	isOwnChannel,
	isSubscribing = false,
	onSubscribe,
}: CreatorDescriptionSectionProps) {
	const subscribersCount = owner?.subscribersCount ?? 0;
	const fullName = owner?.fullName || 'Nova Creator';
	const username = owner?.username || 'creator';
	const avatarUrl = getAvatarSrc(owner?.avatar);
	const initials = fullName
		.split(' ')
		.filter(Boolean)
		.map((n: string) => n[0])
		.join('')
		.slice(0, 2)
		.toUpperCase();

	return (
		<div className="surface-hover rounded-[4px] border border-[var(--border)] bg-[var(--muted)]/40 p-4">
			<div className="flex items-center justify-between gap-3">
				<PrefetchLink
					to={`/channel/${username}`}
					className="group flex min-w-0 items-center gap-3"
				>
					<Avatar className="h-11 w-11 ring-1 ring-[var(--border)]">
						<AvatarImage src={avatarUrl} alt={fullName} />
						<AvatarFallback className="bg-muted/40 text-xs font-bold text-foreground">
							{initials}
						</AvatarFallback>
					</Avatar>

					<div className="min-w-0">
						<h3 className="truncate text-[15px] leading-snug font-medium text-[var(--foreground)]">
							{fullName}
						</h3>
						<p className="metadata-text truncate">
							@{username} • {subscribersCount}{' '}
							{subscribersCount === 1 ? 'subscriber' : 'subscribers'}
						</p>
					</div>
				</PrefetchLink>

				{!isOwnChannel ? (
					<Button
						onClick={onSubscribe}
						disabled={isSubscribing || !owner?._id}
						aria-pressed={isSubscribed}
						className={`gap-1.5 rounded-[3px] px-5 text-xs font-bold transition-all ${
							isSubscribed
								? 'border border-[var(--border)] bg-[var(--muted)] text-[var(--foreground)] hover:bg-[var(--accent)]'
								: 'primary-action bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90'
						}`}
						size="sm"
					>
						{isSubscribed ? (
							<>
								<CheckIcon size={14} />
								<span>Subscribed</span>
							</>
						) : (
							<>
								<UserPlusIcon size={14} />
								<span>Subscribe</span>
							</>
						)}
					</Button>
				) : null}
			</div>

			<div className="mt-4">
				<div className="tabular-numerics metadata-text mb-2 flex items-center gap-3 font-medium">
					<span className="flex items-center gap-1">
						<EyeIcon size={14} />
						{formatViews(views)} views
					</span>
					<span className="timestamp-text flex items-center gap-1">
						<CalendarBlankIcon size={14} />
						{formatUploadTime(createdAt)}
					</span>
				</div>

				<ExpandableDescription
					text={description}
					emptyText="No description provided for this video."
					renderHashtags
					textClassName="text-sm text-foreground/85"
				/>
			</div>
		</div>
	);
}
