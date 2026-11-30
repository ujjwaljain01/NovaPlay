import { useState } from 'react';
import {
	ThumbsUpIcon,
	ThumbsDownIcon,
	ShareNetworkIcon,
	BookmarkSimpleIcon,
	DotsThreeIcon,
	CheckIcon,
} from '@/components/icons';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from '@/components/ui/tooltip';
import { formatViews } from '@/lib/format-views';
import { formatUploadTime } from '@/lib/format-upload-time';

export interface VideoInfoBarProps {
	title: string;
	views: number;
	createdAt: string;
	likeCount: number;
	isLiked: boolean;
	isAuthenticated: boolean;
	isLikePending?: boolean;
	onToggleLike: () => void;
	onOpenSaveModal?: () => void;
}

export function VideoInfoBar({
	title,
	views,
	createdAt,
	likeCount,
	isLiked,
	isAuthenticated,
	isLikePending = false,
	onToggleLike,
	onOpenSaveModal,
}: VideoInfoBarProps) {
	const [disliked, setDisliked] = useState(false);
	const [copied, setCopied] = useState(false);

	const handleLike = () => {
		if (!isAuthenticated) {
			toast.info('Sign in to like this video');
			return;
		}
		if (disliked) setDisliked(false);
		onToggleLike();
	};

	const handleDislike = () => {
		if (!isAuthenticated) {
			toast.info('Sign in to dislike this video');
			return;
		}
		const nextDisliked = !disliked;
		setDisliked(nextDisliked);
		if (nextDisliked && isLiked) {
			onToggleLike();
		}
	};

	const handleShare = () => {
		navigator.clipboard.writeText(window.location.href);
		setCopied(true);
		toast.success('Link copied!');
		setTimeout(() => setCopied(false), 2000);
	};

	const handleSave = () => {
		if (!isAuthenticated) {
			toast.info('Sign in to save to playlist');
			return;
		}
		onOpenSaveModal?.();
	};

	return (
		<div className="space-y-2">
			<h1 className="page-title text-foreground sm:text-[22px]">
				{title}
			</h1>
			<div
				className="hidden flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground lg:flex"
				aria-label="Video keyboard shortcuts"
			>
				<span>Shortcuts</span>
				<span className="inline-flex items-center gap-1"><kbd className="shortcut-keycap rounded-[2px] border border-border px-1 py-0.5 font-mono">K</kbd> Play / pause</span>
				<span className="inline-flex items-center gap-1"><kbd className="shortcut-keycap rounded-[2px] border border-border px-1 py-0.5 font-mono">M</kbd> Mute</span>
				<span className="inline-flex items-center gap-1"><kbd className="shortcut-keycap rounded-[2px] border border-border px-1 py-0.5 font-mono">F</kbd> Fullscreen</span>
				<span className="inline-flex items-center gap-1"><kbd className="shortcut-keycap rounded-[2px] border border-border px-1 py-0.5 font-mono">J / L</kbd> Skip 10s</span>
			</div>

			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="tabular-numerics flex items-center gap-2 text-[13px] text-muted-foreground">
					<span>{formatViews(views)} views</span>
					<span>•</span>
					<span className="timestamp-text">{formatUploadTime(createdAt)}</span>
				</div>

				<div className="flex items-center gap-1.5">
					<div className="flex items-center overflow-hidden rounded-[3px] border border-border/60 bg-muted/50">
						<Button
							variant="ghost"
							size="sm"
							onClick={handleLike}
							disabled={isLikePending}
							aria-pressed={isLiked}
							className={`action-cluster gap-1.5 rounded-[3px] border-r border-border/40 px-3.5 py-2 text-xs font-semibold transition-colors ${
								isLiked ? 'bg-muted/40 text-foreground' : 'text-foreground'
							}`}
						>
							<ThumbsUpIcon size={18} weight={isLiked ? 'fill' : 'regular'} />
							<span className="tabular-numerics">{likeCount > 0 ? likeCount : 'Like'}</span>
						</Button>
						<Button
							variant="ghost"
							size="sm"
							onClick={handleDislike}
							aria-pressed={disliked}
							className={`action-cluster rounded-[3px] px-3 py-2 text-xs transition-colors ${
								disliked ? 'bg-muted text-foreground' : 'text-foreground'
							}`}
						>
							<ThumbsDownIcon size={18} weight={disliked ? 'fill' : 'regular'} />
						</Button>
					</div>

					<Button
						variant="secondary"
						size="sm"
						onClick={handleShare}
						className="gap-1.5 rounded-[3px] px-4 text-xs font-semibold"
					>
						{copied ? (
							<CheckIcon size={14} className="text-[var(--success)]" />
						) : (
							<ShareNetworkIcon size={18} />
						)}
						<span>{copied ? 'Copied' : 'Share'}</span>
					</Button>

					<Tooltip>
						<TooltipTrigger
							render={
								<Button
									variant="secondary"
									size="sm"
									onClick={handleSave}
									aria-label="Save to playlist"
									className="gap-1.5 rounded-[3px] px-4 text-xs font-semibold"
								/>
							}
						>
							<BookmarkSimpleIcon size={18} />
							<span>Save</span>
						</TooltipTrigger>
						<TooltipContent>Save to</TooltipContent>
					</Tooltip>

					<Button
						variant="secondary"
						size="icon"
						className="h-8 w-8 rounded-[3px] sm:hidden"
					>
						<DotsThreeIcon size={18} />
					</Button>
				</div>
			</div>
		</div>
	);
}
