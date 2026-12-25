import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import {
	ChatCircleIcon,
	HeartIcon,
	ShareNetworkIcon,
} from '@/components/icons';
import { formatDuration } from '@/lib/format-duration';
import { formatUploadTime } from '@/lib/format-upload-time';
import { DEFAULT_THUMBNAIL_URL, getThumbnailSrc } from '@/lib/media-fallback';
import {
	useCardExpandStore,
	type ActiveCardExpand,
} from '@/store/card-expand.store';

const EXPAND_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const EXPAND_DURATION_S = 0.68;
const SETTLE_DURATION_S = 0.26;
const CAPTURE_FALLBACK_TIMEOUT_MS = 650;
const EXPAND_FALLBACK_TIMEOUT_MS = 1300;

function computeFallbackTargetRect(kind: ActiveCardExpand['kind']) {
	const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
	const headerOffset = 80;
	if (kind === 'video') {
		const isXl = vw >= 1280;
		const horizontalPad = isXl ? 64 : 48;
		const containerW = Math.min(1440, vw) - horizontalPad;
		const stageW = isXl
			? Math.max(320, containerW - 440 - 24)
			: Math.max(240, containerW);
		const left = (vw - Math.min(1440, vw)) / 2 + (isXl ? 32 : 24);
		return {
			top: headerOffset,
			left,
			width: stageW,
			height: Math.round((stageW * 9) / 16),
			borderRadius: 4,
		};
	}
	const cardW = Math.min(720, Math.max(280, vw - 48));
	return {
		top: headerOffset + 44,
		left: (vw - cardW) / 2,
		width: cardW,
		height: 240,
		borderRadius: 4,
	};
}

/**
 * Shared-element overlay rendered inside AppLayout above route outlets.
 * When a user clicks a video or tweet card, this clones that exact element at
 * its viewport rect and expands it seamlessly into the destination stage.
 */
export function CardExpandOverlay() {
	const active = useCardExpandStore((s) => s.active);
	const beginSettling = useCardExpandStore((s) => s.beginSettling);
	const clearExpand = useCardExpandStore((s) => s.clearExpand);
	const { pathname } = useLocation();
	const mountPathRef = useRef<string | null>(null);

	useEffect(() => {
		if (!active) {
			mountPathRef.current = null;
			return;
		}
		if (mountPathRef.current === null) {
			mountPathRef.current = active.targetPath;
		}
	}, [active]);

	// Cancel if user navigates somewhere else mid-flight
	useEffect(() => {
		if (!active) return;
		if (
			pathname !== active.targetPath &&
			pathname !== mountPathRef.current
		) {
			// Give navigate() one frame to update pathname after startExpand
			const timer = window.setTimeout(() => {
				const current = useCardExpandStore.getState().active;
				if (
					current &&
					current.token === active.token &&
					window.location.pathname !== current.targetPath
				) {
					clearExpand(current.token);
				}
			}, 120);
			return () => window.clearTimeout(timer);
		}
		return undefined;
	}, [active, clearExpand, pathname]);

	// Safety net: never leave an overlay stuck if a target fails to mount
	useEffect(() => {
		if (!active) return;
		if (active.phase === 'captured') {
			const timer = window.setTimeout(() => {
				beginSettling(active.token);
			}, CAPTURE_FALLBACK_TIMEOUT_MS);
			return () => window.clearTimeout(timer);
		}
		if (active.phase === 'expanding') {
			const timer = window.setTimeout(() => {
				beginSettling(active.token);
			}, EXPAND_FALLBACK_TIMEOUT_MS);
			return () => window.clearTimeout(timer);
		}
		if (active.phase === 'settling') {
			const timer = window.setTimeout(
				() => {
					clearExpand(active.token);
				},
				SETTLE_DURATION_S * 1000 + 80,
			);
			return () => window.clearTimeout(timer);
		}
		return undefined;
	}, [active, beginSettling, clearExpand]);

	if (!active) return null;

	const { token, kind, sourceRect, phase } = active;
	const targetRect =
		active.targetRect ??
		(phase === 'expanding' ? computeFallbackTargetRect(kind) : sourceRect);

	const animateRect = phase === 'captured' ? sourceRect : targetRect;
	const isSettling = phase === 'settling';

	return (
		<div
			aria-hidden="true"
			data-card-expand-overlay={kind}
			className="pointer-events-none fixed inset-0 z-[90] overflow-hidden"
		>
			{/* Soft veil so the departing grid steps back while the card grows */}
			<motion.div
				key={`veil-${token}`}
				initial={{ opacity: 0 }}
				animate={{ opacity: isSettling ? 0 : 0.72 }}
				transition={{
					duration: isSettling ? SETTLE_DURATION_S : 0.4,
					ease: EXPAND_EASE,
				}}
				className="fixed inset-0 bg-[var(--background)]"
			/>

			<motion.div
				key={`clone-${token}`}
				initial={{
					top: sourceRect.top,
					left: sourceRect.left,
					width: sourceRect.width,
					height: sourceRect.height,
					borderRadius: sourceRect.borderRadius,
					opacity: 1,
					boxShadow: '0 8px 28px rgba(0, 0, 0, 0.14)',
				}}
				animate={{
					top: animateRect.top,
					left: animateRect.left,
					width: animateRect.width,
					height: animateRect.height,
					borderRadius: animateRect.borderRadius,
					opacity: isSettling ? 0 : 1,
					boxShadow: isSettling
						? '0 0px 0px rgba(0, 0, 0, 0)'
						: phase === 'expanding'
							? '0 16px 48px rgba(0, 0, 0, 0.22)'
							: '0 8px 28px rgba(0, 0, 0, 0.14)',
				}}
				transition={{
					duration: isSettling
						? SETTLE_DURATION_S
						: EXPAND_DURATION_S,
					ease: EXPAND_EASE,
				}}
				onAnimationComplete={() => {
					const current = useCardExpandStore.getState().active;
					if (!current || current.token !== token) return;
					if (current.phase === 'expanding') {
						beginSettling(token);
					} else if (current.phase === 'settling') {
						clearExpand(token);
					}
				}}
				className="fixed overflow-hidden will-change-[top,left,width,height,opacity]"
			>
				{kind === 'video' && active.video ? (
					<div className="relative h-full w-full overflow-hidden bg-[var(--muted)]">
						<img
							src={getThumbnailSrc(active.video.thumbnailUrl)}
							alt=""
							onError={(e) => {
								if (
									e.currentTarget.src !==
									DEFAULT_THUMBNAIL_URL
								) {
									e.currentTarget.src = DEFAULT_THUMBNAIL_URL;
								}
							}}
							className="h-full w-full object-cover"
						/>
						<motion.div
							initial={{ opacity: 1 }}
							animate={{ opacity: phase === 'captured' ? 1 : 0 }}
							transition={{ duration: 0.24, ease: 'easeOut' }}
							className="video-duration tabular-numerics absolute right-2 bottom-2 z-[2] rounded-[2px] bg-black/85 px-2 py-0.5 text-[11px] font-semibold tracking-wider text-white"
						>
							{formatDuration(active.video.duration)}
						</motion.div>
					</div>
				) : kind === 'tweet' && active.tweet ? (
					<div className="flex h-full w-full flex-col justify-between overflow-hidden rounded-[4px] border border-[var(--border)] bg-[var(--card)] p-5">
						<div>
							<div className="mb-3.5 flex items-start justify-between gap-3">
								<div className="flex min-w-0 items-start gap-3">
									<div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--muted)] ring-1 ring-[var(--border)]/60">
										{active.tweet.avatarUrl ? (
											<img
												src={active.tweet.avatarUrl}
												alt=""
												className="h-full w-full object-cover"
											/>
										) : (
											<span className="text-xs font-semibold text-[var(--foreground)]">
												{active.tweet.initials}
											</span>
										)}
									</div>
									<div className="min-w-0">
										<p className="truncate text-[15px] leading-snug font-medium text-[var(--foreground)]">
											{active.tweet.fullName}
										</p>
										<p className="metadata-text truncate">
											@{active.tweet.username}
										</p>
									</div>
								</div>
								<span className="timestamp-text tabular-numerics shrink-0">
									{formatUploadTime(active.tweet.createdAt)}
								</span>
							</div>

							<p className="ml-12 line-clamp-6 whitespace-pre-line break-words text-[15px] leading-relaxed text-[var(--foreground)]">
								{active.tweet.content}
							</p>
						</div>

						<div className="ml-12 mt-4 flex items-center justify-between border-t border-[var(--border)]/50 pt-3 text-[var(--muted-foreground)]">
							<span
								className={`inline-flex items-center gap-1.5 text-xs ${
									active.tweet.isLiked
										? 'font-semibold text-[var(--destructive)]'
										: ''
								}`}
							>
								<HeartIcon
									size={18}
									weight={
										active.tweet.isLiked
											? 'fill'
											: 'regular'
									}
								/>
								<span className="tabular-numerics">
									{active.tweet.likesCount}
								</span>
							</span>
							<span className="inline-flex items-center gap-1.5 text-xs">
								<ChatCircleIcon size={18} />
								<span className="tabular-numerics">
									{active.tweet.commentsCount}
								</span>
							</span>
							<ShareNetworkIcon size={18} />
						</div>
					</div>
				) : null}
			</motion.div>
		</div>
	);
}
