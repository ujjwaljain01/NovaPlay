import { resolveCdnUrl } from '../../../lib/cdn.ts';
import { getThumbnailSrc } from '../../../lib/media-fallback.ts';
import type {
	VideoLifecycleStatus,
	VideoPlaybackMetadata,
	VideoProcessingMetadata,
	VideoSourceMetadata,
} from '../../../types/video.types.ts';

export type WatchPlaybackMode =
	| 'hls'
	| 'progressive-fallback'
	| 'processing-placeholder'
	| 'failed';

export interface WatchPlaybackInput {
	status?: VideoLifecycleStatus | null;
	thumbnailUrl?: string | null;
	hlsUrl?: string | null;
	fallbackVideoUrl?: string | null;
	availableResolutions?: number[] | null;
	source?: VideoSourceMetadata | null;
	playback?: VideoPlaybackMetadata | null;
	processing?: VideoProcessingMetadata | null;
}

export interface WatchPlaybackState {
	mode: WatchPlaybackMode;
	src: string;
	fallbackSrc: string | null;
	hasFallenBack: boolean;
	poster: string;
	progress: number;
	errorMessage: string | null;
	isProcessing: boolean;
	availableResolutions: number[];
}

/**
 * Pure selector determining Watch page playback source and lifecycle UI state.
 * Prioritizes adaptive HLS (.m3u8) when READY, falls back to fallbackVideoUrl when
 * non-READY (QUEUED/PROCESSING/UPLOADING) and web-playable, or renders processing/error UI.
 */
export function resolveWatchPlaybackState(
	video: WatchPlaybackInput | null | undefined,
	cdnBaseUrl?: string,
): WatchPlaybackState {
	if (!video) {
		return {
			mode: 'processing-placeholder',
			src: '',
			fallbackSrc: null,
			hasFallenBack: false,
			poster: getThumbnailSrc(null),
			progress: 0,
			errorMessage: null,
			isProcessing: false,
			availableResolutions: [],
		};
	}

	const poster = getThumbnailSrc(video.thumbnailUrl);
	const availableResolutions = Array.isArray(video.availableResolutions)
		? video.availableResolutions
		: Array.isArray(video.playback?.availableResolutions)
			? video.playback.availableResolutions
			: [];

	if (video.status === 'FAILED') {
		return {
			mode: 'failed',
			src: '',
			fallbackSrc: null,
			hasFallenBack: false,
			poster,
			progress: 0,
			errorMessage:
				video.processing?.error ||
				'Video transcoding failed. Please retry processing.',
			isProcessing: false,
			availableResolutions,
		};
	}

	const hlsSrc =
		resolveCdnUrl(video.hlsUrl || video.playback?.hlsManifestKey, cdnBaseUrl) ||
		'';
	const fallbackSrc =
		resolveCdnUrl(video.fallbackVideoUrl, cdnBaseUrl) ||
		(video.source?.isWebPlayable === true
			? resolveCdnUrl(video.source?.s3Key, cdnBaseUrl)
			: '') ||
		null;

	if (video.status === 'READY' && hlsSrc) {
		return {
			mode: 'hls',
			src: hlsSrc,
			fallbackSrc,
			hasFallenBack: false,
			poster,
			progress: 100,
			errorMessage: null,
			isProcessing: false,
			availableResolutions,
		};
	}

	const isProcessingStatus =
		video.status === 'QUEUED' ||
		video.status === 'PROCESSING' ||
		video.status === 'UPLOADING';

	if (isProcessingStatus || (video.status === 'READY' && !hlsSrc)) {
		const progress = Math.min(
			100,
			Math.max(0, video.processing?.progress ?? 0),
		);

		if (video.source?.isWebPlayable === true && fallbackSrc) {
			return {
				mode: 'progressive-fallback',
				src: fallbackSrc,
				fallbackSrc: null,
				hasFallenBack: true,
				poster,
				progress,
				errorMessage: null,
				isProcessing: isProcessingStatus,
				availableResolutions,
			};
		}

		if (isProcessingStatus) {
			return {
				mode: 'processing-placeholder',
				src: '',
				fallbackSrc: null,
				hasFallenBack: false,
				poster,
				progress,
				errorMessage: null,
				isProcessing: true,
				availableResolutions,
			};
		}

		return {
			mode: 'failed',
			src: '',
			fallbackSrc: null,
			hasFallenBack: false,
			poster,
			progress: 0,
			errorMessage: 'Video stream is currently unavailable.',
			isProcessing: false,
			availableResolutions,
		};
	}

	if (hlsSrc) {
		return {
			mode: 'hls',
			src: hlsSrc,
			fallbackSrc,
			hasFallenBack: false,
			poster,
			progress: 100,
			errorMessage: null,
			isProcessing: false,
			availableResolutions,
		};
	}

	if (fallbackSrc) {
		return {
			mode: 'progressive-fallback',
			src: fallbackSrc,
			fallbackSrc: null,
			hasFallenBack: true,
			poster,
			progress: 100,
			errorMessage: null,
			isProcessing: false,
			availableResolutions,
		};
	}

	return {
		mode: 'failed',
		src: '',
		fallbackSrc: null,
		hasFallenBack: false,
		poster,
		progress: 0,
		errorMessage: 'Video stream is currently unavailable.',
		isProcessing: false,
		availableResolutions,
	};
}

export interface WatchRouteState {
	autoplayOnLoad?: boolean;
}

/**
 * Determines whether the Watch page player should autoplay when a video loads.
 * Keeps autoplay enabled for in-app PUSH navigations and explicit Up Next route state,
 * while disabling it on direct loads, page refreshes, and POP history navigations.
 */
export function resolveWatchAutoPlayOnLoad({
	navigationType,
	locationState,
}: {
	navigationType: 'POP' | 'PUSH' | 'REPLACE';
	locationState: unknown;
}): boolean {
	if (navigationType === 'POP') {
		return false;
	}

	const state =
		locationState && typeof locationState === 'object'
			? (locationState as WatchRouteState)
			: null;

	if (typeof state?.autoplayOnLoad === 'boolean') {
		return state.autoplayOnLoad;
	}

	return navigationType === 'PUSH';
}

/**
 * Single-attempt runtime fallback transition on fatal HLS or media errors.
 * Switches from HLS to fallbackVideoUrl once; any subsequent error transitions to failed without looping.
 */
export function resolveRuntimeHlsFallback(
	state: WatchPlaybackState,
	reason?: string,
): WatchPlaybackState {
	if (
		state.mode === 'hls' &&
		!state.hasFallenBack &&
		state.fallbackSrc &&
		state.fallbackSrc !== state.src
	) {
		return {
			...state,
			mode: 'progressive-fallback',
			src: state.fallbackSrc,
			fallbackSrc: null,
			hasFallenBack: true,
			errorMessage: null,
		};
	}

	return {
		...state,
		mode: 'failed',
		src: '',
		fallbackSrc: null,
		hasFallenBack: true,
		isProcessing: false,
		errorMessage:
			reason || 'Unable to play this video right now. Please try again later.',
	};
}
