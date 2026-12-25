import { useEffect, useRef, useState, type MouseEvent } from 'react';
import {
	CheckIcon,
	CopyIcon,
	DotsThreeVerticalIcon,
	ShareNetworkIcon,
} from '@/components/icons';
import { toast } from 'sonner';
import { PrefetchLink } from '@/components/common/PrefetchLink';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
	MenuModal,
	MenuModalContent,
	MenuModalItem,
	MenuModalTrigger,
} from '@/components/ui/menu-modal';
import { formatUploadTime } from '@/lib/format-upload-time';
import { getAvatarSrc } from '@/lib/media-fallback';
import { copyToClipboard, shareLink } from '@/lib/share';
import type { TweetOwner } from '../types/tweet.types';

interface Props {
	owner?: TweetOwner;
	createdAt: string;
	tweetId?: string;
	shareText?: string;
}

const COPIED_RESET_DELAY_MS = 2000;
const CLIPBOARD_ERROR_MESSAGE =
	'Unable to copy link. Please copy the URL from your browser address bar.';

export function TweetHeader({ owner, createdAt, tweetId, shareText }: Props) {
	const [copied, setCopied] = useState(false);
	const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	useEffect(() => {
		return () => {
			if (copiedTimerRef.current !== null) {
				clearTimeout(copiedTimerRef.current);
			}
		};
	}, []);

	const fullName = owner?.fullName || 'Nova User';
	const username = owner?.username || 'user';
	const avatar = getAvatarSrc(owner?.avatar);
	const initials = fullName
		.split(' ')
		.map((n) => n[0])
		.join('')
		.slice(0, 2)
		.toUpperCase();

	const resolveTargetUrl = () => {
		if (typeof window === 'undefined') return '';
		if (tweetId) return `${window.location.origin}/tweets/${tweetId}`;
		return window.location.href;
	};

	const markCopied = () => {
		if (copiedTimerRef.current !== null) {
			clearTimeout(copiedTimerRef.current);
		}
		setCopied(true);
		copiedTimerRef.current = setTimeout(() => {
			setCopied(false);
			copiedTimerRef.current = null;
		}, COPIED_RESET_DELAY_MS);
	};

	const handleCopy = async (e: MouseEvent) => {
		e.stopPropagation();
		const targetUrl = resolveTargetUrl();
		if (!targetUrl) return;
		const result = await copyToClipboard(targetUrl);
		if (result.status === 'copied') {
			markCopied();
			toast.success('Link copied to clipboard');
			return;
		}
		toast.error(CLIPBOARD_ERROR_MESSAGE);
	};

	const handleShare = async (e: MouseEvent) => {
		e.stopPropagation();
		const targetUrl = resolveTargetUrl();
		if (!targetUrl) return;
		const result = await shareLink({
			title: shareText ? `${fullName}: ${shareText.slice(0, 60)}` : `${fullName} on NovaPlay`,
			url: targetUrl,
		});
		if (result.status === 'shared' || result.status === 'aborted') return;
		if (result.status === 'copied') {
			markCopied();
			toast.success('Tweet link copied to share');
			return;
		}
		toast.error(CLIPBOARD_ERROR_MESSAGE);
	};

	return (
		<div className="mb-3 flex items-start justify-between gap-3">
			<PrefetchLink
				to={`/channel/${username}`}
				onClick={(e) => e.stopPropagation()}
				className="group/author flex min-w-0 items-start gap-3"
			>
				<Avatar className="h-9 w-9 shrink-0 ring-1 ring-border/60 transition-opacity duration-150 group-hover/author:opacity-90">
					<AvatarImage src={avatar} alt={fullName} />
					<AvatarFallback className="bg-muted text-xs font-semibold text-foreground">
						{initials}
					</AvatarFallback>
				</Avatar>

				<div className="min-w-0 flex-1">
					<p className="truncate text-[14.5px] leading-snug font-semibold text-foreground underline-offset-2 group-hover/author:underline">
						{fullName}
					</p>
					<p className="metadata-text truncate text-[12.5px]">
						@{username}
					</p>
				</div>
			</PrefetchLink>

			<div className="flex shrink-0 items-center gap-1 text-muted-foreground">
				<span className="timestamp-text tabular-numerics pr-0.5">
					{formatUploadTime(createdAt)}
				</span>

				<MenuModal>
					<MenuModalTrigger
						stopPropagation
						render={
							<Button
								type="button"
								size="icon"
								variant="ghost"
								aria-label="Tweet options"
								className="h-7 w-7 shrink-0 rounded-[3px] text-muted-foreground transition-colors hover:bg-[var(--accent)] hover:text-foreground [@media(pointer:coarse)]:min-h-10 [@media(pointer:coarse)]:min-w-10"
							/>
						}
					>
						<DotsThreeVerticalIcon size={18} aria-hidden="true" />
					</MenuModalTrigger>
					<MenuModalContent
						align="end"
						sideOffset={6}
						aria-label="Tweet options"
						className="w-48"
					>
						<MenuModalItem
							onClick={(e) => {
								void handleCopy(e);
							}}
						>
							{copied ? (
								<CheckIcon
									data-copy-feedback
									size={16}
									className="text-[var(--success)]"
									aria-hidden="true"
								/>
							) : (
								<CopyIcon size={16} aria-hidden="true" />
							)}
							<span>{copied ? 'Link Copied!' : 'Copy Link'}</span>
						</MenuModalItem>
						<MenuModalItem
							onClick={(e) => {
								void handleShare(e);
							}}
						>
							<ShareNetworkIcon size={16} aria-hidden="true" />
							<span>Share</span>
						</MenuModalItem>
					</MenuModalContent>
				</MenuModal>
			</div>
		</div>
	);
}
