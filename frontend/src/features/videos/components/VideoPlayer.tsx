import { useCallback, useEffect, useRef } from 'react';
import {
	isHLSProvider,
	MediaPlayer,
	MediaProvider,
	Poster,
	SeekButton,
	type MediaPlayerInstance,
	type MediaProviderAdapter,
} from '@vidstack/react';
import {
	DefaultTooltip,
	defaultLayoutIcons,
	DefaultVideoLayout,
} from '@vidstack/react/player/layouts/default';
import Hls, { type ErrorData as HlsErrorData } from 'hls.js';
import { toast } from 'sonner';

import { CaretLeftIcon, CaretRightIcon, PlayIcon } from '@/components/icons';
import { usePlayerGestures } from '@/features/videos/hooks/usePlayerGestures';
import { computeClampedSeekTime, PLAYER_SEEK_STEP_SECONDS } from '@/features/videos/utils/player-gestures';
import { cn } from '@/lib/utils';

interface VideoPlayerProps {
	src: string;
	title: string;
	poster?: string;
	autoPlay?: boolean;
	isHls?: boolean;
	availableResolutions?: number[];
	onFatalPlaybackError?: (info: {
		currentTime: number;
		wasPlaying: boolean;
		isHls: boolean;
		reason: string;
	}) => void;
	onPlay?: () => void;
	onPlaying?: () => void;
	onPause?: () => void;
	onWaiting?: () => void;
	onSeeking?: () => void;
	onSeeked?: () => void;
	onEnded?: () => void;
	className?: string;
}

const PLAYING_CONTROLS_HIDE_DELAY_MS = 2000;
const SeekBackward10CueIcon = defaultLayoutIcons.SeekButton.Backward;
const SeekForward10CueIcon = defaultLayoutIcons.SeekButton.Forward;

export function VideoPlayer({
	src,
	title,
	poster,
	autoPlay = false,
	isHls,
	onFatalPlaybackError,
	onPlay,
	onPlaying,
	onPause,
	onWaiting,
	onSeeking,
	onSeeked,
	onEnded,
	className = '',
}: VideoPlayerProps) {
	const playerRef = useRef<MediaPlayerInstance>(null);
	const onEndedRef = useRef(onEnded);
	const onFatalPlaybackErrorRef = useRef(onFatalPlaybackError);
	const resetGesturesRef = useRef<(() => void) | null>(null);
	const hlsInstanceRef = useRef<Hls | null>(null);
	const hlsCleanupRef = useRef<(() => void) | null>(null);
	const handledErrorForSrcRef = useRef<string | null>(null);
	const endedFiredRef = useRef(false);
	const lastTrackedTimeRef = useRef(0);
	const wasPlayingBeforeCutoverRef = useRef(false);
	const pendingResumeTimeRef = useRef<number | null>(null);
	const previousSrcRef = useRef(src);
	const isHlsSource = isHls ?? /\.m3u8(\?|$)/i.test(src);

	useEffect(() => {
		onEndedRef.current = onEnded;
	}, [onEnded]);

	useEffect(() => {
		onFatalPlaybackErrorRef.current = onFatalPlaybackError;
	}, [onFatalPlaybackError]);

	const destroyActiveHls = useCallback(() => {
		if (hlsCleanupRef.current) {
			hlsCleanupRef.current();
			hlsCleanupRef.current = null;
		}
		if (hlsInstanceRef.current) {
			try {
				hlsInstanceRef.current.detachMedia();
			} catch {
				// Ignore detach errors during teardown
			}
			try {
				hlsInstanceRef.current.destroy();
			} catch {
				// Ignore destroy errors during teardown
			}
			hlsInstanceRef.current = null;
		}
	}, []);

	const reportFatalErrorOnce = useCallback(
		(reason: string) => {
			if (handledErrorForSrcRef.current === src) return;
			handledErrorForSrcRef.current = src;

			const player = playerRef.current;
			const currentTime =
				player && Number.isFinite(player.currentTime) && player.currentTime > 0
					? player.currentTime
					: lastTrackedTimeRef.current;
			const wasPlaying = player ? !player.paused : wasPlayingBeforeCutoverRef.current;

			if (currentTime > 0.5) {
				pendingResumeTimeRef.current = currentTime;
			}
			wasPlayingBeforeCutoverRef.current = wasPlaying;

			destroyActiveHls();
			onFatalPlaybackErrorRef.current?.({
				currentTime,
				wasPlaying,
				isHls: isHlsSource,
				reason,
			});
		},
		[destroyActiveHls, isHlsSource, src],
	);

	useEffect(() => {
		if (previousSrcRef.current && previousSrcRef.current !== src) {
			destroyActiveHls();
			if (lastTrackedTimeRef.current > 0.5) {
				pendingResumeTimeRef.current = lastTrackedTimeRef.current;
			}
		}
		previousSrcRef.current = src;
		handledErrorForSrcRef.current = null;
		endedFiredRef.current = false;
		resetGesturesRef.current?.();
	}, [destroyActiveHls, src]);

	useEffect(() => {
		return () => {
			destroyActiveHls();
		};
	}, [destroyActiveHls]);

	const handleProviderChange = useCallback(
		(provider: MediaProviderAdapter | null) => {
			destroyActiveHls();
			if (isHLSProvider(provider)) {
				provider.library = Hls;
				provider.config = {
					...provider.config,
					enableWorker: true,
				};
			}
		},
		[destroyActiveHls],
	);

	const handleHlsInstance = useCallback(
		(hls: Hls) => {
			destroyActiveHls();
			hlsInstanceRef.current = hls;

			const onHlsError = (_event: string, data: HlsErrorData) => {
				if (data?.fatal) {
					reportFatalErrorOnce(
						data.details || 'Adaptive stream encountered a fatal error.',
					);
				}
			};

			hls.on(Hls.Events.ERROR, onHlsError);
			hlsCleanupRef.current = () => {
				hls.off(Hls.Events.ERROR, onHlsError);
			};
		},
		[destroyActiveHls, reportFatalErrorOnce],
	);

	const handleMediaError = useCallback(() => {
		reportFatalErrorOnce('Media playback failed.');
	}, [reportFatalErrorOnce]);

	const handleCanPlay = useCallback(() => {
		const player = playerRef.current;
		const resumeAt = pendingResumeTimeRef.current;
		if (!player || resumeAt === null) return;
		pendingResumeTimeRef.current = null;
		player.currentTime = resumeAt;
		if (wasPlayingBeforeCutoverRef.current) {
			void player.play().catch(() => {});
		}
	}, []);

	const handleTimeUpdate = useCallback(() => {
		const player = playerRef.current;
		if (!player) return;
		if (Number.isFinite(player.currentTime)) {
			lastTrackedTimeRef.current = player.currentTime;
		}
		wasPlayingBeforeCutoverRef.current = !player.paused;
	}, []);

	const showControlsAwake = useCallback(() => {
		playerRef.current?.controls?.show(0);
	}, []);

	const showControlsWithDelay = useCallback(() => {
		playerRef.current?.controls?.show(PLAYING_CONTROLS_HIDE_DELAY_MS);
	}, []);

	const togglePlayPause = useCallback(() => {
		const player = playerRef.current;
		if (!player) return;
		showControlsWithDelay();
		if (player.paused) {
			void player.play().catch(() => toast.error('Playback could not start'));
		} else {
			void player.pause().catch(() => toast.error('Playback could not pause'));
		}
	}, [showControlsWithDelay]);

	const toggleTouchControls = useCallback(() => {
		const player = playerRef.current;
		if (!player) return;
		if (player.paused) {
			showControlsAwake();
			return;
		}
		if (player.controls?.showing) {
			player.controls.hide(0);
		} else {
			showControlsWithDelay();
		}
	}, [showControlsAwake, showControlsWithDelay]);

	const toggleFullscreen = useCallback(() => {
		const player = playerRef.current;
		if (!player) return;
		showControlsWithDelay();
		const fullscreen = player.el?.ownerDocument.fullscreenElement;
		void (fullscreen
			? player.exitFullscreen().catch(() => toast.error('Could not exit fullscreen'))
			: player.enterFullscreen().catch(() => toast.error('Fullscreen is unavailable')));
	}, [showControlsWithDelay]);

	const handleUserActivity = useCallback(() => {
		if (playerRef.current && !playerRef.current.paused) {
			showControlsWithDelay();
		}
	}, [showControlsWithDelay]);

	const {
		speedBoost,
		seekFeedback,
		gestureAnnouncement,
		recordSeekFeedback,
		resetGestures,
		gestureHandlers,
	} = usePlayerGestures({
		playerRef,
		onTogglePlayPause: togglePlayPause,
		onToggleTouchControls: toggleTouchControls,
		onToggleFullscreen: toggleFullscreen,
		onActivity: handleUserActivity,
	});

	useEffect(() => {
		resetGesturesRef.current = resetGestures;
	}, [resetGestures]);

	useEffect(() => {
		if (!autoPlay) {
			showControlsAwake();
		}
	}, [autoPlay, src, showControlsAwake]);

	const triggerEndedOnce = useCallback(() => {
		if (endedFiredRef.current) return;
		endedFiredRef.current = true;
		resetGesturesRef.current?.();
		showControlsAwake();
		onEndedRef.current?.();
	}, [showControlsAwake]);

	useEffect(() => {
		const player = playerRef.current;
		if (!player) return;

		const handleNativeEnded = () => {
			triggerEndedOnce();
		};

		player.addEventListener('ended', handleNativeEnded);
		return () => {
			player.removeEventListener('ended', handleNativeEnded);
		};
	}, [src, triggerEndedOnce]);

	const handlePlay = () => {
		endedFiredRef.current = false;
		showControlsWithDelay();
		onPlay?.();
	};

	const handlePlaying = () => {
		endedFiredRef.current = false;
		showControlsWithDelay();
		onPlaying?.();
	};

	const handlePause = () => {
		showControlsAwake();
		onPause?.();
	};

	const handleEnded = () => {
		triggerEndedOnce();
	};

	const handleEnd = () => {
		if (!playerRef.current?.state?.loop) {
			triggerEndedOnce();
		}
	};

	const handleWatchShortcut = useCallback(
		(event: KeyboardEvent) => {
			if (
				event.defaultPrevented ||
				event.repeat ||
				event.metaKey ||
				event.ctrlKey ||
				event.altKey ||
				(event.target instanceof HTMLElement &&
					event.target.closest(
						'a, input, textarea, select, button, [contenteditable="true"], [role="button"], [role="slider"], [role="menu"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="dialog"], [role="listbox"], [role="option"], [data-no-watch-shortcuts]',
					))
			) {
				return;
			}

			const player = playerRef.current;
			if (!player) return;

			const key = event.key.toLowerCase();
			if (key === ' ' || key === 'k') {
				event.preventDefault();
				event.stopImmediatePropagation();
				togglePlayPause();
			} else if (key === 'm') {
				event.preventDefault();
				event.stopImmediatePropagation();
				showControlsWithDelay();
				player.muted = !player.muted;
			} else if (key === 'f') {
				event.preventDefault();
				event.stopImmediatePropagation();
				toggleFullscreen();
			} else if (key === 'j' || key === 'l') {
				event.preventDefault();
				event.stopImmediatePropagation();
				showControlsWithDelay();
				const delta = key === 'j' ? -PLAYER_SEEK_STEP_SECONDS : PLAYER_SEEK_STEP_SECONDS;
				player.currentTime = computeClampedSeekTime(
					player.currentTime,
					delta,
					player.duration,
				);
				recordSeekFeedback(delta < 0 ? 'backward' : 'forward');
			}
		},
		[recordSeekFeedback, showControlsWithDelay, toggleFullscreen, togglePlayPause],
	);

	const handleSeekControlClick = useCallback(
		(direction: 'backward' | 'forward') => {
			showControlsWithDelay();
			recordSeekFeedback(direction);
		},
		[recordSeekFeedback, showControlsWithDelay],
	);

	useEffect(() => {
		window.addEventListener('keydown', handleWatchShortcut, true);
		return () => window.removeEventListener('keydown', handleWatchShortcut, true);
	}, [handleWatchShortcut]);

	return (
		<div
			onPointerMove={handleUserActivity}
			onKeyDown={handleUserActivity}
			className={`overflow-hidden rounded-none bg-black shadow-none ring-0 ${className}`}
		>
			<MediaPlayer
				ref={playerRef}
				title={title}
				src={src}
				poster={poster}
				autoPlay={autoPlay}
				playsInline
				controlsDelay={PLAYING_CONTROLS_HIDE_DELAY_MS}
				hideControlsOnMouseLeave={false}
				onPlay={handlePlay}
				onPlaying={handlePlaying}
				onPause={handlePause}
				onWaiting={onWaiting}
				onSeeking={onSeeking}
				onSeeked={onSeeked}
				onTimeUpdate={handleTimeUpdate}
				onCanPlay={handleCanPlay}
				onError={handleMediaError}
				onProviderChange={handleProviderChange}
				onHlsInstance={handleHlsInstance}
				onEnd={handleEnd}
				onEnded={handleEnded}
				onPointerDown={gestureHandlers.onPointerDown}
				onPointerMove={gestureHandlers.onPointerMove}
				onPointerUp={gestureHandlers.onPointerUp}
				onPointerCancel={gestureHandlers.onPointerCancel}
				onPointerLeave={gestureHandlers.onPointerLeave}
				onContextMenu={gestureHandlers.onContextMenu}
				className="player-gesture-surface relative aspect-video w-full select-none"
			>
				<MediaProvider>
					{poster && (
						<Poster
							className="vds-poster"
							src={poster}
							alt={title}
						/>
					)}
				</MediaProvider>
				<DefaultVideoLayout
					icons={defaultLayoutIcons}
					noGestures
					slots={{
						largeLayout: {
							afterPlayButton: (
								<>
									<DefaultTooltip content="Rewind 10s (J)" placement="top">
										<SeekButton
											seconds={-PLAYER_SEEK_STEP_SECONDS}
											aria-label="Rewind 10 seconds"
											data-testid="player-control-seek-backward"
											onClick={() => handleSeekControlClick('backward')}
											className="vds-seek-button vds-button player-control-seek-btn"
										>
											<SeekBackward10CueIcon className="vds-icon" />
										</SeekButton>
									</DefaultTooltip>
									<DefaultTooltip content="Forward 10s (L)" placement="top">
										<SeekButton
											seconds={PLAYER_SEEK_STEP_SECONDS}
											aria-label="Fast forward 10 seconds"
											data-testid="player-control-seek-forward"
											onClick={() => handleSeekControlClick('forward')}
											className="vds-seek-button vds-button player-control-seek-btn"
										>
											<SeekForward10CueIcon className="vds-icon" />
										</SeekButton>
									</DefaultTooltip>
								</>
							),
						},
						smallLayout: {
							beforePlayButton: (
								<SeekButton
									seconds={-PLAYER_SEEK_STEP_SECONDS}
									aria-label="Rewind 10 seconds"
									data-testid="player-mobile-seek-backward"
									onClick={() => handleSeekControlClick('backward')}
									className="vds-seek-button vds-button player-sm-seek-cue"
								>
									<SeekBackward10CueIcon className="vds-icon" />
								</SeekButton>
							),
							afterPlayButton: (
								<SeekButton
									seconds={PLAYER_SEEK_STEP_SECONDS}
									aria-label="Fast forward 10 seconds"
									data-testid="player-mobile-seek-forward"
									onClick={() => handleSeekControlClick('forward')}
									className="vds-seek-button vds-button player-sm-seek-cue"
								>
									<SeekForward10CueIcon className="vds-icon" />
								</SeekButton>
							),
						},
					}}
				/>

				<div
					aria-hidden="true"
					className="pointer-events-none absolute inset-0 z-20 overflow-hidden select-none"
				>
					<div
						data-testid="player-speed-hud"
						data-active={speedBoost.active ? 'true' : 'false'}
						className={cn(
							'player-gesture-hud absolute top-3.5 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold tracking-tight tabular-nums transition-[opacity,transform,visibility] duration-150 ease-out motion-reduce:translate-y-0 motion-reduce:transition-opacity sm:top-4',
							speedBoost.active
								? 'visible translate-y-0 opacity-100'
								: 'invisible -translate-y-1 opacity-0',
						)}
					>
						<span>{speedBoost.rate}x</span>
						<span className="inline-flex items-center -space-x-0.5">
							<PlayIcon
								size={14}
								weight="fill"
								className="player-speed-chevron-1 size-2.5"
							/>
							<PlayIcon
								size={14}
								weight="fill"
								className="player-speed-chevron-2 size-2.5"
							/>
						</span>
					</div>

					{seekFeedback && (
						<div
							data-testid="player-seek-hud"
							data-active={seekFeedback.visible ? 'true' : 'false'}
							data-direction={seekFeedback.direction}
							className={cn(
								'absolute inset-y-0 flex w-[38%] items-center justify-center overflow-hidden transition-opacity duration-150 ease-out sm:w-1/3',
								seekFeedback.direction === 'backward'
									? 'player-seek-zone-left left-0 rounded-r-[999px]'
									: 'player-seek-zone-right right-0 rounded-l-[999px]',
								seekFeedback.visible ? 'opacity-100' : 'opacity-0',
							)}
						>
							<span
								key={seekFeedback.key}
								className="player-seek-ripple pointer-events-none absolute h-40 w-40 rounded-full sm:h-56 sm:w-56"
							/>
							<div className="relative flex flex-col items-center gap-1 text-white drop-shadow-xs">
								{seekFeedback.direction === 'backward' ? (
									<>
										<span className="inline-flex items-center -space-x-1.5">
											<CaretLeftIcon
												size={18}
												weight="fill"
												className="player-seek-chevron-back-1"
											/>
											<CaretLeftIcon
												size={18}
												weight="fill"
												className="player-seek-chevron-back-2"
											/>
											<CaretLeftIcon
												size={18}
												weight="fill"
												className="player-seek-chevron-back-3"
											/>
										</span>
										<span className="tabular-numerics text-xs font-semibold sm:text-sm">
											-{seekFeedback.seconds}s
										</span>
									</>
								) : (
									<>
										<span className="inline-flex items-center -space-x-1.5">
											<CaretRightIcon
												size={18}
												weight="fill"
												className="player-seek-chevron-fwd-1"
											/>
											<CaretRightIcon
												size={18}
												weight="fill"
												className="player-seek-chevron-fwd-2"
											/>
											<CaretRightIcon
												size={18}
												weight="fill"
												className="player-seek-chevron-fwd-3"
											/>
										</span>
										<span className="tabular-numerics text-xs font-semibold sm:text-sm">
											+{seekFeedback.seconds}s
										</span>
									</>
								)}
							</div>
						</div>
					)}
				</div>

				<div
					className="sr-only"
					role="status"
					aria-live="polite"
					aria-atomic="true"
				>
					{gestureAnnouncement}
				</div>
			</MediaPlayer>
		</div>
	);
}
