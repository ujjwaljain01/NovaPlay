import { useCallback, useEffect, useRef } from 'react';
import {
	MediaPlayer,
	MediaProvider,
	Poster,
	type MediaPlayerInstance,
} from '@vidstack/react';
import {
	defaultLayoutIcons,
	DefaultVideoLayout,
} from '@vidstack/react/player/layouts/default';
import { toast } from 'sonner';

import { FastForwardIcon, RewindIcon } from '@/components/icons';
import { usePlayerGestures } from '@/features/videos/hooks/usePlayerGestures';
import { computeClampedSeekTime, PLAYER_SEEK_STEP_SECONDS } from '@/features/videos/utils/player-gestures';

interface VideoPlayerProps {
	src: string;
	title: string;
	poster?: string;
	autoPlay?: boolean;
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

export function VideoPlayer({
	src,
	title,
	poster,
	autoPlay = false,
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
	const resetGesturesRef = useRef<(() => void) | null>(null);
	const endedFiredRef = useRef(false);

	useEffect(() => {
		onEndedRef.current = onEnded;
	}, [onEnded]);

	useEffect(() => {
		endedFiredRef.current = false;
	}, [src]);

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

	const { speedBoost, seekFeedback, resetGestures, gestureHandlers } =
		usePlayerGestures({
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
						'input, textarea, select, button, [contenteditable="true"], [role="button"], [role="slider"], [data-no-watch-shortcuts]',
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
			}
		},
		[showControlsWithDelay, toggleFullscreen, togglePlayPause],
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
				onEnd={handleEnd}
				onEnded={handleEnded}
				onPointerDown={gestureHandlers.onPointerDown}
				onPointerMove={gestureHandlers.onPointerMove}
				onPointerUp={gestureHandlers.onPointerUp}
				onPointerCancel={gestureHandlers.onPointerCancel}
				onPointerLeave={gestureHandlers.onPointerLeave}
				className="relative aspect-video w-full"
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
				<DefaultVideoLayout icons={defaultLayoutIcons} noGestures />

				<div
					className="pointer-events-none absolute inset-0 z-20 select-none"
					aria-live="polite"
				>
					{speedBoost.active && (
						<div
							data-testid="player-speed-hud"
							className="player-gesture-hud player-gesture-seek-pulse absolute top-4 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-[3px] px-3 py-1 text-xs font-semibold tabular-nums"
						>
							<FastForwardIcon size={14} weight="fill" />
							<span>{speedBoost.rate}x</span>
							<span className="sr-only">Playback speed 2x active</span>
						</div>
					)}

					{seekFeedback && (
						<div
							key={seekFeedback.key}
							data-testid="player-seek-hud"
							className={`player-gesture-hud player-gesture-seek-pulse absolute top-1/2 flex -translate-y-1/2 items-center gap-1.5 rounded-[3px] px-3 py-1.5 text-sm font-semibold tabular-nums ${
								seekFeedback.direction === 'backward'
									? 'left-5 sm:left-10'
									: 'right-5 sm:right-10'
							}`}
						>
							{seekFeedback.direction === 'backward' ? (
								<>
									<RewindIcon size={16} weight="fill" />
									<span>-{seekFeedback.seconds}s</span>
								</>
							) : (
								<>
									<span>+{seekFeedback.seconds}s</span>
									<FastForwardIcon size={16} weight="fill" />
								</>
							)}
						</div>
					)}
				</div>
			</MediaPlayer>
		</div>
	);
}
