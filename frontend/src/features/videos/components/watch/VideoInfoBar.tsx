import { useEffect, useRef, useState } from 'react';
import {
	ThumbsUpIcon,
	ShareNetworkIcon,
	BookmarkSimpleIcon,
	CheckIcon,
	WarningCircleIcon,
	XIcon,
} from '@/components/icons';
import { toast } from 'sonner';

import { SaveButton } from '@/components/common/SaveButton';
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
import { cn } from '@/lib/utils';

export interface VideoInfoBarProps {
	videoId?: string;
	title: string;
	views: number;
	createdAt: string;
	likeCount: number;
	isLiked: boolean;
	isSaved?: boolean;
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
	isSaved = false,
	isAuthenticated,
	isLikePending = false,
	onToggleLike,
	onOpenSaveModal,
}: VideoInfoBarProps) {
	const [copiedForKey, setCopiedForKey] = useState<string | null>(null);
	const [shareFallback, setShareFallback] = useState<{
		key: string;
		url: string;
		message: string;
	} | null>(null);
	const [shareAnnouncement, setShareAnnouncement] = useState<{
		key: string;
		text: string;
	} | null>(null);
	const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const announcementTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	const contextKey = videoId ?? '__current__';
	const copied = copiedForKey === contextKey;
	const activeFallback =
		shareFallback && shareFallback.key === contextKey ? shareFallback : null;
	const activeAnnouncement =
		shareAnnouncement && shareAnnouncement.key === contextKey
			? shareAnnouncement.text
			: '';

	useEffect(() => {
		return () => {
			if (copiedTimerRef.current !== null) {
				clearTimeout(copiedTimerRef.current);
			}
			if (announcementTimerRef.current !== null) {
				clearTimeout(announcementTimerRef.current);
			}
		};
	}, []);

	const shareUrl =
		typeof window !== 'undefined'
			? videoId
				? `${window.location.origin}/watch/${videoId}`
				: window.location.href
			: '';

	const announceShareStatus = (text: string) => {
		if (announcementTimerRef.current !== null) {
			clearTimeout(announcementTimerRef.current);
		}
		setShareAnnouncement({ key: contextKey, text });
		announcementTimerRef.current = setTimeout(() => {
			setShareAnnouncement(null);
			announcementTimerRef.current = null;
		}, COPIED_RESET_DELAY_MS);
	};

	const markCopiedSuccess = () => {
		if (copiedTimerRef.current !== null) {
			clearTimeout(copiedTimerRef.current);
		}
		setShareFallback(null);
		setCopiedForKey(contextKey);
		announceShareStatus('Video link copied to clipboard.');
		copiedTimerRef.current = setTimeout(() => {
			setCopiedForKey(null);
			copiedTimerRef.current = null;
		}, COPIED_RESET_DELAY_MS);
	};

	const handleClipboardFailure = (failedUrl: string, message: string) => {
		setCopiedForKey(null);
		setShareFallback({ key: contextKey, url: failedUrl, message });
		announceShareStatus(message);
	};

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
			setShareFallback(null);
			return;
		}

		if (result.status === 'copied') {
			markCopiedSuccess();
			toast.success('Link copied!');
			return;
		}

		handleClipboardFailure(shareUrl, CLIPBOARD_ERROR_MESSAGE);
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
		<div className="space-y-2.5">
			<h1 className="page-title break-words text-foreground sm:text-[22px]">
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

			<div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
				<div className="tabular-numerics flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground">
					<span>{formatViews(views)} views</span>
					<span aria-hidden="true">•</span>
					<span className="timestamp-text">{formatUploadTime(createdAt)}</span>
				</div>

				<div className="flex flex-wrap items-center gap-2 sm:gap-1.5">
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
						className="action-cluster min-h-11 min-w-11 gap-1.5 rounded-[3px] px-4 text-xs font-semibold transition-colors sm:min-h-9 sm:px-3.5 [@media(pointer:coarse)]:min-h-11"
					>
						<ThumbsUpIcon size={18} weight={isLiked ? 'fill' : 'regular'} aria-hidden="true" />
						<span className="tabular-numerics">{likeCount > 0 ? likeCount : 'Like'}</span>
					</Button>

					<Button
						variant="secondary"
						size="sm"
						onClick={() => {
							void handleShare();
						}}
						className={cn(
							'hidden h-9 gap-1.5 rounded-[3px] px-4 text-xs font-semibold sm:inline-flex [@media(pointer:coarse)]:min-h-11',
							copied &&
								'border border-[var(--success)]/45 bg-[var(--success)]/12 text-foreground hover:bg-[var(--success)]/18',
						)}
					>
						{copied ? (
							<CheckIcon size={18} className="text-[var(--success)]" aria-hidden="true" />
						) : (
							<ShareNetworkIcon size={18} aria-hidden="true" />
						)}
						<span>{copied ? 'Copied' : 'Share'}</span>
					</Button>

					<Tooltip>
						<TooltipTrigger
							render={
								<SaveButton
									variant="secondary"
									size="sm"
									isSaved={isSaved}
									idleIcon={<BookmarkSimpleIcon size={18} aria-hidden="true" />}
									onClick={handleSave}
									aria-pressed={isSaved}
									aria-label={
										isSaved
											? 'Saved to playlist — manage playlists'
											: 'Save to playlist'
									}
									className="hidden h-9 rounded-[3px] px-4 text-xs font-semibold sm:inline-flex [@media(pointer:coarse)]:min-h-11"
								/>
							}
						/>
						<TooltipContent>
							{isSaved ? 'Saved — manage playlists' : 'Save to'}
						</TooltipContent>
					</Tooltip>

					<VideoMenu
						videoId={videoId}
						url={shareUrl}
						title={title}
						onOpenSaveModal={onOpenSaveModal}
						onShareSuccess={() => markCopiedSuccess()}
						onShareError={handleClipboardFailure}
						triggerAriaLabel="More video actions"
						triggerVariant="secondary"
						triggerIcon="horizontal"
						triggerClassName="h-11 w-11 min-h-11 min-w-11 text-foreground sm:hidden"
					/>
				</div>
			</div>

			{activeFallback && (
				<div
					role="status"
					className="flex flex-col gap-2 rounded-[4px] border border-[var(--destructive)]/35 bg-[var(--card)] p-3 text-xs text-[var(--card-foreground)] sm:flex-row sm:items-center sm:justify-between"
				>
					<div className="flex min-w-0 items-start gap-2 sm:items-center">
						<WarningCircleIcon
							size={16}
							className="mt-0.5 shrink-0 text-[var(--destructive)] sm:mt-0"
							aria-hidden="true"
						/>
						<span className="leading-snug text-muted-foreground">
							{activeFallback.message}
						</span>
					</div>
					<div className="flex min-w-0 items-center gap-1.5 sm:max-w-xs sm:flex-1">
						<input
							type="text"
							readOnly
							value={activeFallback.url}
							aria-label="Video link to copy manually"
							onFocus={(e) => e.currentTarget.select()}
							onClick={(e) => e.currentTarget.select()}
							className="min-h-11 min-w-0 flex-1 rounded-[3px] border border-[var(--border)] bg-[var(--background)] px-2.5 font-mono text-xs text-foreground select-all focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none sm:min-h-9"
						/>
						<Button
							type="button"
							variant="ghost"
							size="icon"
							onClick={() => setShareFallback(null)}
							aria-label="Dismiss copy link prompt"
							className="h-11 w-11 shrink-0 rounded-[3px] text-muted-foreground hover:text-foreground sm:h-9 sm:w-9"
						>
							<XIcon size={16} aria-hidden="true" />
						</Button>
					</div>
				</div>
			)}

			<div
				className="sr-only"
				role="status"
				aria-live="polite"
				aria-atomic="true"
			>
				{activeAnnouncement}
			</div>
		</div>
	);
}
