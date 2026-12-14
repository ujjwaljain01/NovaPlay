export type R2UploadType = 'avatar' | 'coverImage' | 'video' | 'thumbnail';

export interface RequestUploadUrlParams {
	fileName: string;
	fileType: string;
	fileSize: number;
	uploadType: R2UploadType;
}

export interface PresignedUploadResponse {
	uploadUrl: string;
	publicId: string;
	publicUrl: string;
}

export interface R2UploadResult {
	publicId: string;
	publicUrl: string;
}

export interface UploadProgressEvent {
	loaded: number;
	total: number;
	percentage: number;
}

export interface UploadBinaryToR2Params {
	uploadUrl: string;
	file: File;
	contentType?: string;
	onProgress?: (progress: UploadProgressEvent) => void;
	signal?: AbortSignal;
	timeoutMs?: number;
}

export interface FallbackUploadParams {
	file: File;
	uploadType: R2UploadType;
	onProgress?: (progress: UploadProgressEvent) => void;
	signal?: AbortSignal;
}

export interface UploadMediaToR2Options {
	file: File;
	uploadType: R2UploadType;
	onProgress?: (progress: UploadProgressEvent) => void;
	signal?: AbortSignal;
	maxDirectRetries?: number;
	baseBackoffMs?: number;
	presignTtlRefreshMs?: number;
	timeoutMs?: number;
}

export interface UploadMediaToR2Deps {
	requestPresignedUrl: (
		params: RequestUploadUrlParams,
		signal?: AbortSignal,
	) => Promise<PresignedUploadResponse>;
	uploadDirectPut?: (params: UploadBinaryToR2Params) => Promise<void>;
	uploadViaFallback: (params: FallbackUploadParams) => Promise<R2UploadResult>;
	sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
	now?: () => number;
}

const DEFAULT_MAX_DIRECT_RETRIES = 2;
const DEFAULT_BASE_BACKOFF_MS = 500;
const DEFAULT_PRESIGN_REFRESH_MS = 10 * 60 * 1000; // 10 minutes (within 15 min TTL)
const IMAGE_TIMEOUT_MS = 60_000;
const VIDEO_TIMEOUT_MS = 300_000;

export class R2DirectUploadError extends Error {
	statusCode: number;
	isTransient: boolean;
	isExpiredPresign: boolean;

	constructor(
		message: string,
		{
			statusCode = 0,
			isTransient = true,
			isExpiredPresign = false,
		}: {
			statusCode?: number;
			isTransient?: boolean;
			isExpiredPresign?: boolean;
		} = {},
	) {
		super(message);
		this.name = 'R2DirectUploadError';
		this.statusCode = statusCode;
		this.isTransient = isTransient;
		this.isExpiredPresign = isExpiredPresign;
	}
}

export const isAbortError = (error: unknown): boolean => {
	if (error instanceof DOMException && error.name === 'AbortError') {
		return true;
	}
	if (error && typeof error === 'object') {
		const err = error as { name?: string; code?: string };
		return err.name === 'AbortError' || err.name === 'CanceledError' || err.code === 'ERR_CANCELED';
	}
	return false;
};

const getHttpStatus = (error: unknown): number | undefined => {
	if (!error || typeof error !== 'object') return undefined;
	const err = error as {
		statusCode?: number;
		response?: { status?: number; data?: { statusCode?: number } };
	};
	return err.statusCode ?? err.response?.status ?? err.response?.data?.statusCode;
};

const isNonRetryablePresignError = (error: unknown): boolean => {
	const status = getHttpStatus(error);
	return status !== undefined && status >= 400 && status < 500 && status !== 408 && status !== 429;
};

const extractErrorMessage = (error: unknown, fallback: string): string => {
	if (error && typeof error === 'object') {
		const err = error as {
			response?: { data?: { message?: string } };
			message?: string;
		};
		if (err.response?.data?.message) {
			return err.response.data.message;
		}
		if (err.message) {
			return err.message;
		}
	}
	return fallback;
};

const defaultSleep = (ms: number, signal?: AbortSignal): Promise<void> =>
	new Promise((resolve, reject) => {
		if (signal?.aborted) {
			reject(new DOMException('Upload aborted', 'AbortError'));
			return;
		}
		const onAbort = () => {
			clearTimeout(timer);
			reject(new DOMException('Upload aborted', 'AbortError'));
		};
		const timer = setTimeout(() => {
			signal?.removeEventListener('abort', onAbort);
			resolve();
		}, ms);
		signal?.addEventListener('abort', onAbort, { once: true });
	});

/**
 * Uploads a File directly to Cloudflare R2 via XMLHttpRequest with progress,
 * timeout detection, and AbortSignal cancellation.
 */
export const uploadBinaryWithXhr = ({
	uploadUrl,
	file,
	contentType,
	onProgress,
	signal,
	timeoutMs,
}: UploadBinaryToR2Params): Promise<void> =>
	new Promise((resolve, reject) => {
		if (signal?.aborted) {
			reject(new DOMException('Upload aborted', 'AbortError'));
			return;
		}

		const xhr = new XMLHttpRequest();

		const cleanup = () => {
			signal?.removeEventListener('abort', handleAbort);
		};

		const handleAbort = () => {
			xhr.abort();
		};

		signal?.addEventListener('abort', handleAbort, { once: true });

		if (timeoutMs && timeoutMs > 0) {
			xhr.timeout = timeoutMs;
		}

		xhr.upload.onprogress = (event) => {
			if (!event.lengthComputable || event.total <= 0) return;
			const percentage = Math.min(
				100,
				Math.round((event.loaded / event.total) * 100),
			);
			onProgress?.({
				loaded: event.loaded,
				total: event.total,
				percentage,
			});
		};

		xhr.onload = () => {
			cleanup();
			if (xhr.status >= 200 && xhr.status < 300) {
				onProgress?.({
					loaded: file.size,
					total: file.size,
					percentage: 100,
				});
				resolve();
				return;
			}
			const isExpiredPresign = xhr.status === 403;
			const isTransient =
				xhr.status === 0 ||
				xhr.status === 408 ||
				xhr.status === 429 ||
				xhr.status >= 500;
			reject(
				new R2DirectUploadError(
					`Storage upload failed with status ${xhr.status}`,
					{
						statusCode: xhr.status,
						isTransient: isTransient || isExpiredPresign,
						isExpiredPresign,
					},
				),
			);
		};

		xhr.onerror = () => {
			cleanup();
			reject(
				new R2DirectUploadError('Network error during storage upload', {
					statusCode: 0,
					isTransient: true,
				}),
			);
		};

		xhr.ontimeout = () => {
			cleanup();
			reject(
				new R2DirectUploadError('Storage upload timed out', {
					statusCode: 408,
					isTransient: true,
				}),
			);
		};

		xhr.onabort = () => {
			cleanup();
			reject(new DOMException('Upload aborted', 'AbortError'));
		};

		xhr.open('PUT', uploadUrl);
		xhr.setRequestHeader(
			'Content-Type',
			contentType || file.type || 'application/octet-stream',
		);
		xhr.send(file);
	});

const getDefaultMimeForUploadType = (uploadType: R2UploadType): string =>
	uploadType === 'video' ? 'video/mp4' : 'image/jpeg';

/**
 * Orchestrates validated presigned R2 upload with exponential-backoff retries,
 * expired presigned URL refresh, and automatic backend proxy fallback.
 */
export async function uploadMediaToR2(
	{
		file,
		uploadType,
		onProgress,
		signal,
		maxDirectRetries = DEFAULT_MAX_DIRECT_RETRIES,
		baseBackoffMs = DEFAULT_BASE_BACKOFF_MS,
		presignTtlRefreshMs = DEFAULT_PRESIGN_REFRESH_MS,
		timeoutMs,
	}: UploadMediaToR2Options,
	deps: UploadMediaToR2Deps,
): Promise<R2UploadResult> {
	if (signal?.aborted) {
		throw new DOMException('Upload aborted', 'AbortError');
	}

	const sleep = deps.sleep ?? defaultSleep;
	const now = deps.now ?? Date.now;
	const directPut = deps.uploadDirectPut ?? uploadBinaryWithXhr;
	const effectiveTimeout =
		timeoutMs ?? (uploadType === 'video' ? VIDEO_TIMEOUT_MS : IMAGE_TIMEOUT_MS);

	const presignParams: RequestUploadUrlParams = {
		fileName: file.name,
		fileType: file.type || getDefaultMimeForUploadType(uploadType),
		fileSize: file.size,
		uploadType,
	};

	let presigned: PresignedUploadResponse;
	let presignedAt = now();

	try {
		presigned = await deps.requestPresignedUrl(presignParams, signal);
	} catch (error) {
		if (isAbortError(error)) {
			throw new DOMException('Upload aborted', 'AbortError');
		}
		if (isNonRetryablePresignError(error)) {
			throw new Error(
				extractErrorMessage(error, 'File validation failed before upload.'),
				{ cause: error },
			);
		}
		// Presign endpoint unavailable or transient error: try fallback before failing
		try {
			return await deps.uploadViaFallback({
				file,
				uploadType,
				onProgress,
				signal,
			});
		} catch (fallbackError) {
			if (isAbortError(fallbackError)) {
				throw new DOMException('Upload aborted', 'AbortError');
			}
			throw new Error(
				extractErrorMessage(
					fallbackError,
					extractErrorMessage(error, `Failed to upload ${uploadType}.`),
				),
				{ cause: fallbackError },
			);
		}
	}

	let lastDirectError: unknown = null;
	const totalDirectAttempts = 1 + Math.max(0, maxDirectRetries);

	for (let attempt = 0; attempt < totalDirectAttempts; attempt += 1) {
		if (attempt > 0) {
			const delayMs = baseBackoffMs * Math.pow(2, attempt - 1);
			await sleep(delayMs, signal);

			const isExpired =
				(lastDirectError instanceof R2DirectUploadError &&
					lastDirectError.isExpiredPresign) ||
				now() - presignedAt >= presignTtlRefreshMs;

			if (isExpired) {
				presigned = await deps.requestPresignedUrl(presignParams, signal);
				presignedAt = now();
			}
		}

		try {
			await directPut({
				uploadUrl: presigned.uploadUrl,
				file,
				onProgress,
				signal,
				timeoutMs: effectiveTimeout,
			});

			return {
				publicId: presigned.publicId,
				publicUrl: presigned.publicUrl,
			};
		} catch (error) {
			if (isAbortError(error)) {
				throw new DOMException('Upload aborted', 'AbortError');
			}
			lastDirectError = error;
		}
	}

	try {
		return await deps.uploadViaFallback({
			file,
			uploadType,
			onProgress,
			signal,
		});
	} catch (fallbackError) {
		if (isAbortError(fallbackError)) {
			throw new DOMException('Upload aborted', 'AbortError');
		}
		throw new Error(
			extractErrorMessage(
				fallbackError,
				extractErrorMessage(
					lastDirectError,
					`Failed to upload ${uploadType} to storage.`,
				),
			),
			{ cause: fallbackError },
		);
	}
}
