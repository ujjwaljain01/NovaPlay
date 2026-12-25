import { useCallback, useEffect, useRef, useState } from 'react';
import type {
	MouseEvent as ReactMouseEvent,
	PointerEvent as ReactPointerEvent,
	RefObject,
} from 'react';
import type { MediaPlayerInstance } from '@vidstack/react';
import {
	advanceSeekAccumulation,
	classifyGestureZone,
	computeClampedSeekTime,
	exceedsMoveTolerance,
	isInteractivePlayerTarget,
	PLAYER_HOLD_DELAY_MS,
	PLAYER_HOLD_SPEED_RATE,
	PLAYER_SEEK_ACCUMULATION_WINDOW_MS,
	PLAYER_TAP_DISAMBIGUATION_MS,
	shouldPreventGestureContextMenu,
	type PlayerGestureZone,
	type PlayerSeekDirection,
	type SeekAccumulationState,
} from '@/features/videos/utils/player-gestures';

export interface SpeedBoostFeedback {
	active: boolean;
	rate: number;
}

export interface SeekFeedback {
	direction: PlayerSeekDirection;
	seconds: number;
	key: number;
	visible: boolean;
}

export interface UsePlayerGesturesOptions {
	playerRef: RefObject<MediaPlayerInstance | null>;
	surfaceRef?: RefObject<HTMLElement | null>;
	onTogglePlayPause: () => void;
	onToggleTouchControls: (wasControlsShowing: boolean) => void;
	onToggleFullscreen: () => void;
	onActivity?: () => void;
}

interface ActivePointerState {
	pointerId: number;
	startX: number;
	startY: number;
	pointerType: string;
	dragged: boolean;
	holdActivated: boolean;
	wasControlsShowing: boolean;
}

const SEEK_HUD_FADE_MS = 180;
const SEEK_SR_SETTLE_DELAY_MS = 350;
const HOLD_CONTEXT_MENU_GRACE_MS = 450;

const INITIAL_ACCUMULATION: SeekAccumulationState = {
	zone: null,
	seconds: 0,
	lastSeekAt: 0,
};

export function usePlayerGestures({
	playerRef,
	surfaceRef,
	onTogglePlayPause,
	onToggleTouchControls,
	onToggleFullscreen,
	onActivity,
}: UsePlayerGesturesOptions) {
	const [speedBoost, setSpeedBoost] = useState<SpeedBoostFeedback>({
		active: false,
		rate: PLAYER_HOLD_SPEED_RATE,
	});
	const [seekFeedback, setSeekFeedback] = useState<SeekFeedback | null>(null);
	const [gestureAnnouncement, setGestureAnnouncement] = useState('');

	const activePointerRef = useRef<ActivePointerState | null>(null);
	const lastPointerTypeRef = useRef<string>('mouse');
	const lastHoldEndedAtRef = useRef<number>(0);
	const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const priorPlaybackRateRef = useRef<number | null>(null);
	const pendingSingleTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
		null,
	);
	const lastTapRef = useRef<{ zone: PlayerGestureZone; timestamp: number } | null>(
		null,
	);
	const seekAccumulationRef =
		useRef<SeekAccumulationState>(INITIAL_ACCUMULATION);
	const seekResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const seekFadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const srSeekTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const seekFeedbackSeqRef = useRef(0);

	const clearHoldTimer = useCallback(() => {
		if (holdTimerRef.current !== null) {
			clearTimeout(holdTimerRef.current);
			holdTimerRef.current = null;
		}
	}, []);

	const clearPendingSingleTap = useCallback(() => {
		if (pendingSingleTapTimerRef.current !== null) {
			clearTimeout(pendingSingleTapTimerRef.current);
			pendingSingleTapTimerRef.current = null;
		}
	}, []);

	const clearSeekResetTimer = useCallback(() => {
		if (seekResetTimerRef.current !== null) {
			clearTimeout(seekResetTimerRef.current);
			seekResetTimerRef.current = null;
		}
	}, []);

	const clearSeekFadeTimer = useCallback(() => {
		if (seekFadeTimerRef.current !== null) {
			clearTimeout(seekFadeTimerRef.current);
			seekFadeTimerRef.current = null;
		}
	}, []);

	const clearSrSeekTimer = useCallback(() => {
		if (srSeekTimerRef.current !== null) {
			clearTimeout(srSeekTimerRef.current);
			srSeekTimerRef.current = null;
		}
	}, []);

	const resetSeekAccumulation = useCallback(() => {
		clearSeekResetTimer();
		clearSeekFadeTimer();
		clearSrSeekTimer();
		seekAccumulationRef.current = INITIAL_ACCUMULATION;
		setSeekFeedback(null);
	}, [clearSeekFadeTimer, clearSeekResetTimer, clearSrSeekTimer]);

	const restoreSpeedBoost = useCallback(
		(announce = true) => {
			clearHoldTimer();
			const restoredRate = priorPlaybackRateRef.current;
			if (restoredRate !== null) {
				const player = playerRef.current;
				if (player) {
					player.playbackRate = restoredRate;
				}
				priorPlaybackRateRef.current = null;
				lastHoldEndedAtRef.current = Date.now();
				if (announce) {
					setGestureAnnouncement(
						`Playback speed restored to ${restoredRate}x`,
					);
				}
			}
			setSpeedBoost((prev) =>
				prev.active ? { active: false, rate: PLAYER_HOLD_SPEED_RATE } : prev,
			);
		},
		[clearHoldTimer, playerRef],
	);

	const resetGestures = useCallback(() => {
		activePointerRef.current = null;
		lastTapRef.current = null;
		clearPendingSingleTap();
		restoreSpeedBoost(false);
		resetSeekAccumulation();
		setGestureAnnouncement('');
	}, [clearPendingSingleTap, resetSeekAccumulation, restoreSpeedBoost]);

	useEffect(() => {
		const player = playerRef.current;
		const handleWindowBlur = () => {
			if (activePointerRef.current?.holdActivated || priorPlaybackRateRef.current !== null) {
				activePointerRef.current = null;
				restoreSpeedBoost(true);
			}
		};

		const handleVisibilityChange = () => {
			if (document.visibilityState !== 'visible') {
				handleWindowBlur();
			}
		};

		window.addEventListener('blur', handleWindowBlur);
		document.addEventListener('visibilitychange', handleVisibilityChange);
		return () => {
			window.removeEventListener('blur', handleWindowBlur);
			document.removeEventListener('visibilitychange', handleVisibilityChange);
			clearHoldTimer();
			clearPendingSingleTap();
			clearSeekResetTimer();
			clearSeekFadeTimer();
			clearSrSeekTimer();
			if (priorPlaybackRateRef.current !== null && player) {
				player.playbackRate = priorPlaybackRateRef.current;
				priorPlaybackRateRef.current = null;
			}
		};
	}, [
		clearHoldTimer,
		clearPendingSingleTap,
		clearSeekFadeTimer,
		clearSeekResetTimer,
		clearSrSeekTimer,
		playerRef,
		restoreSpeedBoost,
	]);

	const recordSeekFeedback = useCallback(
		(direction: PlayerSeekDirection, nowMs: number = Date.now()) => {
			const zone = direction === 'backward' ? 'left' : 'right';
			const nextState = advanceSeekAccumulation(
				seekAccumulationRef.current,
				zone,
				nowMs,
			);
			seekAccumulationRef.current = {
				zone: nextState.zone,
				seconds: nextState.seconds,
				lastSeekAt: nextState.lastSeekAt,
			};

			clearSeekFadeTimer();
			seekFeedbackSeqRef.current += 1;
			setSeekFeedback({
				direction: nextState.direction,
				seconds: nextState.seconds,
				key: seekFeedbackSeqRef.current,
				visible: true,
			});

			clearSrSeekTimer();
			srSeekTimerRef.current = setTimeout(() => {
				srSeekTimerRef.current = null;
				setGestureAnnouncement(
					nextState.direction === 'backward'
						? `Rewound ${nextState.seconds} seconds`
						: `Skipped forward ${nextState.seconds} seconds`,
				);
			}, SEEK_SR_SETTLE_DELAY_MS);

			clearSeekResetTimer();
			seekResetTimerRef.current = setTimeout(() => {
				seekAccumulationRef.current = INITIAL_ACCUMULATION;
				seekResetTimerRef.current = null;
				setSeekFeedback((prev) =>
					prev ? { ...prev, visible: false } : null,
				);
				seekFadeTimerRef.current = setTimeout(() => {
					seekFadeTimerRef.current = null;
					setSeekFeedback(null);
				}, SEEK_HUD_FADE_MS);
			}, PLAYER_SEEK_ACCUMULATION_WINDOW_MS);

			return nextState;
		},
		[clearSeekFadeTimer, clearSeekResetTimer, clearSrSeekTimer],
	);

	const triggerZoneSeek = useCallback(
		(zone: 'left' | 'right', nowMs: number) => {
			const player = playerRef.current;
			if (!player) return;

			const direction: PlayerSeekDirection =
				zone === 'left' ? 'backward' : 'forward';
			const nextState = recordSeekFeedback(direction, nowMs);

			player.currentTime = computeClampedSeekTime(
				player.currentTime,
				nextState.deltaSeconds,
				player.duration,
			);
		},
		[playerRef, recordSeekFeedback],
	);

	const onPointerDown = useCallback(
		(event: ReactPointerEvent<HTMLElement>) => {
			lastPointerTypeRef.current = event.pointerType || 'mouse';
			if (event.pointerType === 'mouse' && event.button !== 0) {
				return;
			}
			if (isInteractivePlayerTarget(event.target)) {
				return;
			}
			// Multi-touch safety: cancel any active single-pointer hold when a second pointer touches down.
			if (
				activePointerRef.current &&
				activePointerRef.current.pointerId !== event.pointerId
			) {
				activePointerRef.current = null;
				restoreSpeedBoost(true);
				return;
			}

			const pointerId = event.pointerId;
			activePointerRef.current = {
				pointerId,
				startX: event.clientX,
				startY: event.clientY,
				pointerType: event.pointerType,
				dragged: false,
				holdActivated: false,
				wasControlsShowing: Boolean(playerRef.current?.controls?.showing),
			};

			clearHoldTimer();
			holdTimerRef.current = setTimeout(() => {
				holdTimerRef.current = null;
				const active = activePointerRef.current;
				if (!active || active.pointerId !== pointerId || active.dragged) {
					return;
				}
				const player = playerRef.current;
				if (!player) return;

				if (priorPlaybackRateRef.current === null) {
					const currentRate = player.playbackRate;
					priorPlaybackRateRef.current =
						Number.isFinite(currentRate) && currentRate > 0 ? currentRate : 1;
				}
				player.playbackRate = PLAYER_HOLD_SPEED_RATE;
				active.holdActivated = true;
				lastTapRef.current = null;
				clearPendingSingleTap();
				setSpeedBoost({ active: true, rate: PLAYER_HOLD_SPEED_RATE });
				setGestureAnnouncement(`Playback speed ${PLAYER_HOLD_SPEED_RATE}x`);
				onActivity?.();
			}, PLAYER_HOLD_DELAY_MS);
		},
		[clearHoldTimer, clearPendingSingleTap, onActivity, playerRef, restoreSpeedBoost],
	);

	const onPointerMove = useCallback(
		(event: ReactPointerEvent<HTMLElement>) => {
			const active = activePointerRef.current;
			if (!active || active.pointerId !== event.pointerId) return;

			if (
				!active.holdActivated &&
				!active.dragged &&
				exceedsMoveTolerance(
					active.startX,
					active.startY,
					event.clientX,
					event.clientY,
				)
			) {
				active.dragged = true;
				clearHoldTimer();
			}
		},
		[clearHoldTimer],
	);

	const onPointerUp = useCallback(
		(event: ReactPointerEvent<HTMLElement>) => {
			const active = activePointerRef.current;
			if (!active || active.pointerId !== event.pointerId) return;

			activePointerRef.current = null;
			clearHoldTimer();

			if (active.holdActivated) {
				restoreSpeedBoost(true);
				return;
			}

			if (active.dragged || isInteractivePlayerTarget(event.target)) {
				lastTapRef.current = null;
				return;
			}

			const rect =
				surfaceRef?.current?.getBoundingClientRect() ??
				playerRef.current?.el?.getBoundingClientRect() ??
				event.currentTarget.getBoundingClientRect();
			const zone = classifyGestureZone(event.clientX, rect.left, rect.width);
			const nowMs = Date.now();

			// Continuation taps during an active seek window immediately accumulate without toggling playback.
			if (
				zone !== 'center' &&
				seekAccumulationRef.current.zone === zone &&
				nowMs - seekAccumulationRef.current.lastSeekAt <=
					PLAYER_SEEK_ACCUMULATION_WINDOW_MS
			) {
				clearPendingSingleTap();
				lastTapRef.current = null;
				triggerZoneSeek(zone, nowMs);
				onActivity?.();
				return;
			}

			const lastTap = lastTapRef.current;
			if (
				lastTap &&
				lastTap.zone === zone &&
				nowMs - lastTap.timestamp <= PLAYER_TAP_DISAMBIGUATION_MS
			) {
				clearPendingSingleTap();
				lastTapRef.current = null;

				if (zone === 'center') {
					resetSeekAccumulation();
					onToggleFullscreen();
				} else {
					triggerZoneSeek(zone, nowMs);
				}
				onActivity?.();
				return;
			}

			if (
				seekAccumulationRef.current.zone !== null &&
				seekAccumulationRef.current.zone !== zone
			) {
				resetSeekAccumulation();
			}

			lastTapRef.current = { zone, timestamp: nowMs };
			clearPendingSingleTap();
			const pointerType = active.pointerType;
			const wasControlsShowing = active.wasControlsShowing;
			pendingSingleTapTimerRef.current = setTimeout(() => {
				pendingSingleTapTimerRef.current = null;
				lastTapRef.current = null;
				if (pointerType === 'mouse') {
					onTogglePlayPause();
				} else {
					onToggleTouchControls(wasControlsShowing);
				}
			}, PLAYER_TAP_DISAMBIGUATION_MS);
		},
		[
			clearHoldTimer,
			clearPendingSingleTap,
			onActivity,
			onToggleFullscreen,
			onTogglePlayPause,
			onToggleTouchControls,
			resetSeekAccumulation,
			restoreSpeedBoost,
			playerRef,
			surfaceRef,
			triggerZoneSeek,
		],
	);

	const onPointerCancel = useCallback(
		(event: ReactPointerEvent<HTMLElement>) => {
			const active = activePointerRef.current;
			if (!active || active.pointerId !== event.pointerId) return;
			activePointerRef.current = null;
			clearHoldTimer();
			if (active.holdActivated) {
				restoreSpeedBoost(true);
			}
		},
		[clearHoldTimer, restoreSpeedBoost],
	);

	const onPointerLeave = useCallback(() => {
		const active = activePointerRef.current;
		if (!active) return;
		activePointerRef.current = null;
		clearHoldTimer();
		if (active.holdActivated) {
			restoreSpeedBoost(true);
		}
	}, [clearHoldTimer, restoreSpeedBoost]);

	const onContextMenu = useCallback(
		(event: ReactMouseEvent<HTMLElement>) => {
			const active = activePointerRef.current;
			const recentlyHeld =
				Date.now() - lastHoldEndedAtRef.current < HOLD_CONTEXT_MENU_GRACE_MS;
			if (
				shouldPreventGestureContextMenu({
					isInteractiveTarget: isInteractivePlayerTarget(event.target),
					pointerType: active?.pointerType ?? lastPointerTypeRef.current,
					holdActivated: Boolean(active?.holdActivated),
					recentlyHeld,
				})
			) {
				event.preventDefault();
			}
		},
		[],
	);

	return {
		speedBoost,
		seekFeedback,
		gestureAnnouncement,
		recordSeekFeedback,
		resetGestures,
		gestureHandlers: {
			onPointerDown,
			onPointerMove,
			onPointerUp,
			onPointerCancel,
			onPointerLeave,
			onContextMenu,
		},
	};
}
