import { useState } from 'react';
import { DEFAULT_COVER_URL, getCoverImageSrc } from '@/lib/media-fallback';
import { cn } from '@/lib/utils';

interface CoverBannerImageProps {
	src?: string | null;
	alt: string;
	className?: string;
}

/**
 * Renders a channel cover banner with automatic fallback to DEFAULT_COVER_URL
 * (and a themed CSS surface if the fallback asset itself fails) so broken URLs
 * never expose raw alt text.
 */
export function CoverBannerImage({
	src,
	alt,
	className,
}: CoverBannerImageProps) {
	const resolvedSrc = getCoverImageSrc(src);
	const [failedPrimarySrc, setFailedPrimarySrc] = useState<string | null>(null);
	const [fallbackFailed, setFallbackFailed] = useState(false);

	const activeSrc =
		failedPrimarySrc === resolvedSrc ? DEFAULT_COVER_URL : resolvedSrc;

	if (fallbackFailed) {
		return (
			<div
				role="img"
				aria-label={alt}
				className={cn(
					'h-full w-full bg-gradient-to-br from-[var(--muted)] via-[var(--card)] to-[var(--accent)]',
					className,
					
				)}
			/>
		);
	}

	return (
		<img
			src={activeSrc}
			alt={alt}
			onError={() => {
				if (activeSrc !== DEFAULT_COVER_URL) {
					setFailedPrimarySrc(resolvedSrc);
				} else {
					setFallbackFailed(true);
				}
			}}
			className={cn('h-full w-full bg-black object-contain', className)}
		/>
	);
}
