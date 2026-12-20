import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
	BookmarkSimpleIcon,
	CheckIcon,
	ClockIcon,
	CopyIcon,
	DotsThreeIcon,
	DotsThreeVerticalIcon,
	ShareNetworkIcon,
} from '@/components/icons';
import { toast } from 'sonner';
import {
	BottomSheet,
	BottomSheetItem,
	BottomSheetSeparator,
} from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuthStore } from '@/features/auth/auth.store';
import { useSaveToWatchLater } from '@/features/playlist/hooks/useSaveToWatchLater';
import { useIsMobile } from '@/hooks/useIsMobile';
import { copyToClipboard, shareLink } from '@/lib/share';
import { cn } from '@/lib/utils';
import { ROUTES } from '@/routes/route-paths';

export interface VideoMenuProps {
	videoId?: string;
	url?: string;
	title?: string;
	thumbnail?: string;
	duration?: number;
	ownerName?: string;
	onOpenSaveModal?: () => void;
	onShareSuccess?: (url: string) => void;
	onShareError?: (url: string, message: string) => void;
	triggerAriaLabel?: string;
	triggerVariant?: 'ghost' | 'secondary' | 'outline';
	triggerClassName?: string;
	triggerIcon?: 'vertical' | 'horizontal';
}

const COPIED_RESET_DELAY_MS = 2000;
const CLIPBOARD_ERROR_MESSAGE =
	'Unable to copy link. Please copy the URL from your browser address bar.';

export function VideoMenu({
	videoId,
	url,
	title,
	thumbnail,
	duration,
	ownerName,
	onOpenSaveModal,
	onShareSuccess,
	onShareError,
	triggerAriaLabel = 'Video options',
	triggerVariant = 'ghost',
	triggerClassName,
	triggerIcon = 'vertical',
}: VideoMenuProps) {
	const isMobile = useIsMobile();
	const [sheetOpen, setSheetOpen] = useState(false);
	const [copied, setCopied] = useState(false);
	const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const navigate = useNavigate();
	const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
	const saveToWatchLaterMutation = useSaveToWatchLater();

	useEffect(() => {
		return () => {
			if (copiedTimerRef.current !== null) {
				clearTimeout(copiedTimerRef.current);
			}
		};
	}, []);

	const resolveTargetUrl = () => {
		if (url) return url;
		if (videoId && typeof window !== 'undefined') {
			return `${window.location.origin}/watch/${videoId}`;
		}
		return typeof window !== 'undefined' ? window.location.href : '';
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

	const handleCopy = async (e: React.MouseEvent) => {
		e.stopPropagation();
		setSheetOpen(false);
		const targetUrl = resolveTargetUrl();
		if (!targetUrl) return;

		const result = await copyToClipboard(targetUrl);
		if (result.status === 'copied') {
			markCopied();
			onShareSuccess?.(targetUrl);
			toast.success('Link copied to clipboard');
			return;
		}
		onShareError?.(targetUrl, CLIPBOARD_ERROR_MESSAGE);
		toast.error(CLIPBOARD_ERROR_MESSAGE);
	};

	const handleSaveToPlaylist = (e: React.MouseEvent) => {
		e.stopPropagation();
		setSheetOpen(false);
		if (!onOpenSaveModal) return;

		if (!isAuthenticated) {
			toast.info('Sign in to save to playlist');
			return;
		}
		onOpenSaveModal();
	};

	const handleSaveToWatchLater = (e: React.MouseEvent) => {
		e.stopPropagation();
		setSheetOpen(false);
		if (!videoId) return;

		if (!isAuthenticated) {
			toast.info('Sign in to save videos to Watch Later');
			navigate(ROUTES.LOGIN);
			return;
		}

		saveToWatchLaterMutation.mutate({
			videoId,
			video: {
				_id: videoId,
				title: title ?? 'Saved video',
				thumbnailUrl: thumbnail || null,
				duration: duration ?? 0,
				owner: ownerName ? { _id: '', fullName: ownerName } : undefined,
			},
		});
	};

	const handleShare = async (e: React.MouseEvent) => {
		e.stopPropagation();
		setSheetOpen(false);
		const targetUrl = resolveTargetUrl();
		if (!targetUrl) return;

		const result = await shareLink({ title, url: targetUrl });
		if (result.status === 'shared' || result.status === 'aborted') {
			return;
		}
		if (result.status === 'copied') {
			markCopied();
			onShareSuccess?.(targetUrl);
			toast.success('Video link copied to share');
			return;
		}
		onShareError?.(targetUrl, CLIPBOARD_ERROR_MESSAGE);
		toast.error(CLIPBOARD_ERROR_MESSAGE);
	};

	const triggerIconNode =
		triggerIcon === 'horizontal' ? (
			<DotsThreeIcon size={18} weight="regular" aria-hidden="true" />
		) : (
			<DotsThreeVerticalIcon size={18} weight="regular" aria-hidden="true" />
		);

	if (isMobile) {
		return (
			<>
				<Button
					type="button"
					size="icon"
					variant={triggerVariant}
					aria-label={triggerAriaLabel}
					aria-expanded={sheetOpen}
					aria-haspopup="dialog"
					onClick={(e) => {
						e.stopPropagation();
						setSheetOpen(true);
					}}
					className={cn(
						"relative h-8 w-8 shrink-0 rounded-[3px] text-muted-foreground transition-colors before:absolute before:-inset-2.5 before:content-[''] hover:bg-muted/80 hover:text-foreground [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11",
						triggerClassName,
					)}
				>
					{triggerIconNode}
				</Button>

				<BottomSheet
					open={sheetOpen}
					onOpenChange={setSheetOpen}
					title={title?.trim() || 'Video options'}
				>
					<div role="menu" aria-label={triggerAriaLabel} className="space-y-1">
						{onOpenSaveModal && (
							<BottomSheetItem
								role="menuitem"
								onClick={handleSaveToPlaylist}
							>
								<BookmarkSimpleIcon size={18} aria-hidden="true" />
								<span>Save to playlist</span>
							</BottomSheetItem>
						)}
						{videoId && (
							<BottomSheetItem
								role="menuitem"
								disabled={saveToWatchLaterMutation.isPending}
								onClick={handleSaveToWatchLater}
							>
								<ClockIcon size={18} aria-hidden="true" />
								<span>Save to Watch Later</span>
							</BottomSheetItem>
						)}
						{(onOpenSaveModal || videoId) && <BottomSheetSeparator />}
						<BottomSheetItem
							role="menuitem"
							onClick={(e) => {
								void handleCopy(e);
							}}
						>
							{copied ? (
								<CheckIcon
									data-copy-feedback
									size={18}
									className="text-[var(--success)]"
									aria-hidden="true"
								/>
							) : (
								<CopyIcon size={18} aria-hidden="true" />
							)}
							<span>{copied ? 'Link Copied!' : 'Copy Link'}</span>
						</BottomSheetItem>
						<BottomSheetItem
							role="menuitem"
							onClick={(e) => {
								void handleShare(e);
							}}
						>
							<ShareNetworkIcon size={18} aria-hidden="true" />
							<span>Share</span>
						</BottomSheetItem>
					</div>
				</BottomSheet>
			</>
		);
	}

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={
					<Button
						size="icon"
						variant={triggerVariant}
						aria-label={triggerAriaLabel}
						className={cn(
							'h-8 w-8 shrink-0 rounded-[3px] text-muted-foreground transition-colors hover:bg-muted/80 hover:text-foreground [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11',
							triggerClassName,
						)}
						onClick={(e) => e.stopPropagation()}
					/>
				}
			>
				{triggerIconNode}
			</DropdownMenuTrigger>
			<DropdownMenuContent
				align="end"
				className="w-56 max-w-[calc(100vw-1.5rem)] rounded-[3px] border border-[var(--border)] bg-[var(--popover)] p-1 text-[var(--popover-foreground)] shadow-none"
			>
				{onOpenSaveModal && (
					<DropdownMenuItem
						onClick={handleSaveToPlaylist}
						className="min-h-11 cursor-pointer gap-2.5 rounded-[3px] py-2 sm:min-h-9"
					>
						<BookmarkSimpleIcon size={16} aria-hidden="true" />
						<span>Save to playlist</span>
					</DropdownMenuItem>
				)}
				{videoId && (
					<DropdownMenuItem
						onClick={handleSaveToWatchLater}
						disabled={saveToWatchLaterMutation.isPending}
						className="min-h-11 cursor-pointer gap-2.5 rounded-[3px] py-2 sm:min-h-9"
					>
						<ClockIcon size={16} aria-hidden="true" />
						<span>Save to Watch Later</span>
					</DropdownMenuItem>
				)}
				{(onOpenSaveModal || videoId) && <DropdownMenuSeparator />}
				<DropdownMenuItem
					onClick={(e) => {
						void handleCopy(e);
					}}
					className="min-h-11 cursor-pointer gap-2.5 rounded-[3px] py-2 sm:min-h-9"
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
				</DropdownMenuItem>
				<DropdownMenuItem
					onClick={(e) => {
						void handleShare(e);
					}}
					className="min-h-11 cursor-pointer gap-2.5 rounded-[3px] py-2 sm:min-h-9"
				>
					<ShareNetworkIcon size={16} aria-hidden="true" />
					<span>Share</span>
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
