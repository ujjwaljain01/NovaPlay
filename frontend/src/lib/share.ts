export type ShareFailureReason = 'clipboard_unavailable' | 'clipboard_denied';

export type CopyToClipboardResult =
	| { status: 'copied' }
	| { status: 'failed'; reason: ShareFailureReason };

export type ShareLinkResult =
	| { status: 'shared' }
	| CopyToClipboardResult
	| { status: 'aborted' };

export interface ShareNavigatorLike {
	share?: (data: ShareData) => Promise<void>;
	clipboard?: {
		writeText?: (text: string) => Promise<void>;
	};
}

export interface ShareLinkOptions {
	title?: string;
	url: string;
	navigatorObj?: ShareNavigatorLike;
}

export function isShareAbortError(error: unknown): boolean {
	if (!error || typeof error !== 'object') return false;
	return (error as { name?: unknown }).name === 'AbortError';
}

export async function copyToClipboard(
	text: string,
	navigatorObj: ShareNavigatorLike | undefined = typeof navigator !== 'undefined'
		? navigator
		: undefined,
): Promise<CopyToClipboardResult> {
	const writeText = navigatorObj?.clipboard?.writeText;
	if (typeof writeText !== 'function') {
		return { status: 'failed', reason: 'clipboard_unavailable' };
	}

	try {
		await writeText.call(navigatorObj?.clipboard, text);
		return { status: 'copied' };
	} catch {
		return { status: 'failed', reason: 'clipboard_denied' };
	}
}

export async function shareLink({
	title,
	url,
	navigatorObj = typeof navigator !== 'undefined' ? navigator : undefined,
}: ShareLinkOptions): Promise<ShareLinkResult> {
	const shareFn = navigatorObj?.share;
	if (typeof shareFn === 'function') {
		try {
			const payload: ShareData = title ? { title, url } : { url };
			await shareFn.call(navigatorObj, payload);
			return { status: 'shared' };
		} catch (error) {
			if (isShareAbortError(error)) {
				return { status: 'aborted' };
			}
		}
	}

	return copyToClipboard(url, navigatorObj);
}
