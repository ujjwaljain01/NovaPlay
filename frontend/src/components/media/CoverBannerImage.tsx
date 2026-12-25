import { useState } from 'react';
import { MaskRevealImage } from '@/components/motion';
import { DEFAULT_COVER_URL, getCoverImageSrc } from '@/lib/media-fallback';
import { cn } from '@/lib/utils';

interface CoverBannerImageProps {
	src?: string | null;
	alt: string;
	className?: string;
}

/**
 * Renders a channel cover banner with a motion mask-to-reveal shutter and
 * automatic fallback to DEFAULT_COVER_URL (or a themed CSS surface if the
 * fallback asset itself fails) so broken URLs never expose raw alt text.
 */
export function CoverBannerImage({
	src,
	alt,
	className,
}: CoverBannerImageProps) {
	const resolvedSrc = getCoverImageSrc(src);
	const [fallbackFailed, setFallbackFailed] = useState(false);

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
		<MaskRevealImage
			src={resolvedSrc}
			fallbackSrc={DEFAULT_COVER_URL}
			alt={alt}
			direction="center"
			duration={0.82}
			scaleFrom={1.04}
			loading="eager"
			onFinalError={() => setFallbackFailed(true)}
			wrapperClassName="bg-black"
			className={cn('h-full w-full bg-black object-contain', className)}
		/>
	);
}
