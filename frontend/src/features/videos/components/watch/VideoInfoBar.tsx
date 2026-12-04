import { useEffect, useRef, useState } from 'react';
import {
	ThumbsUpIcon,
	ShareNetworkIcon,
	BookmarkSimpleIcon,
	CheckIcon,
} from '@/components/icons';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from '@/components/ui/tooltip';
import { VideoMenu } from '@/features/videos/components/VideoMenu';
import { shareLink } from '@/lib/share';
import { formatViews } from '@/lib/format-views';
import { formatUploadTime } from '@/lib/format-upload-time';

export interface VideoInfoBarProps {
	videoId?: string;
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

const COPIED_RESET_DELAY_MS = 2000;
const CLIPBOARD_ERROR_MESSAGE =
	'Unable to copy link. Please copy the URL from your browser address bar.';

export function VideoInfoBar({
	videoId,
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
	const [copied, setCopied] = useState(false);
	const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	useEffect(() => {
		return () => {
			if (copiedTimerRef.current !== null) {
				clearTimeout(copiedTimerRef.current);
			}
		};
	}, []);

	const shareUrl =
		typeof window !== 'undefined'
			? videoId
				? `${window.location.origin}/watch/${videoId}`
				: window.location.href
			: '';

	const handleLike = () => {
		if (!isAuthenticated) {
			toast.info('Sign in to like this video');
			return;
		}
		onToggleLike();
	};

	const handleShare = async () => {
		if (!shareUrl) return;
		const result = await shareLink({ title, url: shareUrl });

		if (result.status === 'shared' || result.status === 'aborted') {
			return;
		}

		if (result.status === 'copied') {
			if (copiedTimerRef.current !== null) {
				clearTimeout(copiedTimerRef.current);
			}
			setCopied(true);
			toast.success('Link copied!');
			copiedTimerRef.current = setTimeout(() => {
				setCopied(false);
				copiedTimerRef.current = null;
			}, COPIED_RESET_DELAY_MS);
			return;
		}

		toast.error(CLIPBOARD_ERROR_MESSAGE);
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
					<Button
						variant={isLiked ? 'default' : 'secondary'}
						size="sm"
						onClick={handleLike}
						disabled={isLikePending}
						aria-pressed={isLiked}
						aria-label={
							isLiked
								? `Unlike video, ${likeCount} ${likeCount === 1 ? 'like' : 'likes'}`
								: likeCount > 0
									? `Like video, ${likeCount} ${likeCount === 1 ? 'like' : 'likes'}`
									: 'Like video'
						}
						className="action-cluster min-h-11 gap-1.5 rounded-[3px] px-4 text-xs font-semibold transition-colors sm:min-h-9 sm:px-3.5"
					>
						<ThumbsUpIcon size={18} weight={isLiked ? 'fill' : 'regular'} />
						<span className="tabular-numerics">{likeCount > 0 ? likeCount : 'Like'}</span>
					</Button>

					<Button
						variant="secondary"
						size="sm"
						onClick={() => {
							void handleShare();
						}}
						className="hidden h-9 gap-1.5 rounded-[3px] px-4 text-xs font-semibold sm:inline-flex"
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
									className="hidden h-9 gap-1.5 rounded-[3px] px-4 text-xs font-semibold sm:inline-flex"
								/>
							}
						>
							<BookmarkSimpleIcon size={18} />
							<span>Save</span>
						</TooltipTrigger>
						<TooltipContent>Save to</TooltipContent>
					</Tooltip>

					<VideoMenu
						videoId={videoId}
						url={shareUrl}
						title={title}
						onOpenSaveModal={onOpenSaveModal}
						triggerAriaLabel="More video actions"
						triggerVariant="secondary"
						triggerIcon="horizontal"
						triggerClassName="min-h-11 min-w-11 text-foreground sm:hidden"
					/>
				</div>
			</div>
		</div>
	);
}
