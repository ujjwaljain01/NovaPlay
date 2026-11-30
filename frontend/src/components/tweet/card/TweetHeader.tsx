import { DotsThreeIcon } from '@/components/icons';

import { Button } from '@/components/ui/button';

import { formatUploadTime } from '@/lib/format-upload-time';
import { getAvatarSrc } from '@/lib/media-fallback';

import type { TweetOwner } from '@/types/tweet.types';

interface Props {
	owner: TweetOwner;

	createdAt: string;
}

export function TweetHeader({ owner, createdAt }: Props) {
	return (
		<div className="mb-4 flex items-start justify-between">
			<div className="flex gap-3">
				<img
					src={getAvatarSrc(owner.avatar)}
					alt={owner.fullName}
					className="h-11 w-11 rounded-full object-cover"
				/>

				<div>
					<p className="font-medium">{owner.fullName}</p>

					<p className="text-sm text-muted-foreground">
						@{owner.username}
					</p>
				</div>
			</div>

			<div className="flex items-center gap-2">
				<span className="metadata-text tabular-numerics">
					{formatUploadTime(createdAt)}
				</span>

				<Button size="icon" variant="ghost">
					<DotsThreeIcon />
				</Button>
			</div>
		</div>
	);
}
