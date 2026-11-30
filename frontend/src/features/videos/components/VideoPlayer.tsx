import { useCallback, useEffect, useRef } from 'react';
import {
	MediaPlayer,
	MediaProvider,
	Poster,
	type MediaPlayerInstance,
} from '@vidstack/react';
import { defaultLayoutIcons, DefaultVideoLayout } from '@vidstack/react/player/layouts/default';
import { toast } from 'sonner';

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

	useEffect(() => {
		if (!autoPlay) {
			showControlsAwake();
		}
	}, [autoPlay, src, showControlsAwake]);

	const triggerEndedOnce = useCallback(() => {
		if (endedFiredRef.current) return;
		endedFiredRef.current = true;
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

	const handleUserActivity = () => {
		if (playerRef.current && !playerRef.current.paused) {
			showControlsWithDelay();
		}
	};

	const handleWatchShortcut = useCallback((event: KeyboardEvent) => {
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
			showControlsWithDelay();
			if (player.paused) {
				void player.play().catch(() => toast.error('Playback could not start'));
			} else {
				void player.pause().catch(() => toast.error('Playback could not pause'));
			}
		} else if (key === 'm') {
			event.preventDefault();
			event.stopImmediatePropagation();
			showControlsWithDelay();
			player.muted = !player.muted;
		} else if (key === 'f') {
			event.preventDefault();
			event.stopImmediatePropagation();
			showControlsWithDelay();
			const fullscreen = player.el?.ownerDocument.fullscreenElement;
			void (fullscreen
				? player.exitFullscreen().catch(() => toast.error('Could not exit fullscreen'))
				: player.enterFullscreen().catch(() => toast.error('Fullscreen is unavailable')));
		} else if (key === 'j' || key === 'l') {
			event.preventDefault();
			event.stopImmediatePropagation();
			showControlsWithDelay();
			const nextTime = player.currentTime + (key === 'j' ? -10 : 10);
			player.currentTime = Math.max(
				0,
				Number.isFinite(player.duration) ? Math.min(player.duration, nextTime) : nextTime,
			);
		}
	}, [showControlsWithDelay]);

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
				className="aspect-video w-full"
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
				<DefaultVideoLayout icons={defaultLayoutIcons} />
			</MediaPlayer>
		</div>
	);
}
