import { resolveCdnUrl } from '../../../lib/cdn.ts';
import type {
	VideoLifecycleStatus,
	VideoPlaybackMetadata,
	VideoProcessingMetadata,
	VideoSourceMetadata,
} from '../../../types/video.types.ts';

export type WatchPlaybackMode =
	| 'hls'
	| 'raw-fallback'
	| 'processing-placeholder'
	| 'failed'
	| 'legacy';

export interface WatchPlaybackInput {
	status?: VideoLifecycleStatus | null;
	videoFile?: string | null;
	thumbnail?: string | null;
	thumbnailUrl?: string | null;
	hlsUrl?: string | null;
	rawUrl?: string | null;
	source?: VideoSourceMetadata | null;
	playback?: VideoPlaybackMetadata | null;
	processing?: VideoProcessingMetadata | null;
}

export interface WatchPlaybackState {
	mode: WatchPlaybackMode;
	src: string;
	poster: string;
	progress: number;
	errorMessage: string | null;
	isProcessing: boolean;
}

/**
 * Pure selector determining Watch page playback source and lifecycle UI state.
 */
export function resolveWatchPlaybackState(
	video: WatchPlaybackInput | null | undefined,
	cdnBaseUrl?: string,
): WatchPlaybackState {
	if (!video) {
		return {
			mode: 'processing-placeholder',
			src: '',
			poster: '',
			progress: 0,
			errorMessage: null,
			isProcessing: false,
		};
	}

	const poster =
		resolveCdnUrl(video.playback?.thumbnailKey, cdnBaseUrl) ||
		video.thumbnailUrl ||
		video.thumbnail ||
		'';

	if (video.status === 'FAILED') {
		return {
			mode: 'failed',
			src: '',
			poster,
			progress: 0,
			errorMessage:
				video.processing?.error ||
				'Video transcoding failed. Please retry processing.',
			isProcessing: false,
		};
	}

	if (video.status === 'READY') {
		const hlsSrc =
			resolveCdnUrl(video.playback?.hlsManifestKey, cdnBaseUrl) ||
			video.hlsUrl ||
			'';
		if (hlsSrc) {
			return {
				mode: 'hls',
				src: hlsSrc,
				poster,
				progress: 100,
				errorMessage: null,
				isProcessing: false,
			};
		}
		if (video.videoFile) {
			return {
				mode: 'legacy',
				src: video.videoFile,
				poster,
				progress: 100,
				errorMessage: null,
				isProcessing: false,
			};
		}
	}

	if (video.status === 'PROCESSING' || video.status === 'UPLOADING') {
		const progress = Math.min(
			100,
			Math.max(0, video.processing?.progress ?? 0),
		);
		const rawSrc =
			resolveCdnUrl(video.source?.s3Key, cdnBaseUrl) || video.rawUrl || '';

		if (
			video.status === 'PROCESSING' &&
			video.source?.isWebPlayable === true &&
			rawSrc
		) {
			return {
				mode: 'raw-fallback',
				src: rawSrc,
				poster,
				progress,
				errorMessage: null,
				isProcessing: true,
			};
		}

		return {
			mode: 'processing-placeholder',
			src: '',
			poster,
			progress,
			errorMessage: null,
			isProcessing: true,
		};
	}

	const legacyHls =
		resolveCdnUrl(video.playback?.hlsManifestKey, cdnBaseUrl) ||
		video.hlsUrl ||
		'';
	if (legacyHls) {
		return {
			mode: 'hls',
			src: legacyHls,
			poster,
			progress: 100,
			errorMessage: null,
			isProcessing: false,
		};
	}

	return {
		mode: 'legacy',
		src: video.videoFile || '',
		poster,
		progress: 100,
		errorMessage: null,
		isProcessing: false,
	};
}
