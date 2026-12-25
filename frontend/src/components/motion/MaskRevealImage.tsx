import {
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
	type ImgHTMLAttributes,
	type SyntheticEvent,
} from 'react';
import { motion, useInView, useReducedMotion } from 'motion/react';
import { cn } from '@/lib/utils';
import {
	getMaskClipPath,
	type MaskRevealDirection,
} from './mask-reveal.utils';

const REVEAL_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const SKELETON_HANDOFF_DELAY_S = 0.22;

function isInsideActiveSkeletonHandoff(el: HTMLElement | null): boolean {
	const contentHost = el?.closest('[data-skeleton-handoff="content"]');
	if (!contentHost) return false;
	const prev = contentHost.previousElementSibling;
	return Boolean(prev && prev.matches('[data-skeleton-handoff="loader"]'));
}

export interface MaskRevealImageProps
	extends Omit<
		ImgHTMLAttributes<HTMLImageElement>,
		'src' | 'alt' | 'className'
	> {
	src: string;
	alt: string;
	fallbackSrc?: string;
	direction?: MaskRevealDirection;
	duration?: number;
	delay?: number;
	scaleFrom?: number;
	className?: string;
	wrapperClassName?: string;
	onFinalError?: () => void;
}

/**
 * Motion-powered mask-to-reveal image component for thumbnails and cover banners.
 * Uses a calm static backing (never a competing shimmer) and waits for any
 * active LoadingTransition skeleton cross-dissolve to clear before sweeping
 * the clip-path curtain open.
 */
export function MaskRevealImage({
	src,
	alt,
	fallbackSrc,
	direction = 'up',
	duration = 0.58,
	delay = 0,
	scaleFrom = 1.05,
	className,
	wrapperClassName,
	loading = 'lazy',
	decoding = 'async',
	onLoad,
	onError,
	onFinalError,
	...imgProps
}: MaskRevealImageProps) {
	const shouldReduceMotion = useReducedMotion();
	const containerRef = useRef<HTMLDivElement>(null);
	const imgRef = useRef<HTMLImageElement>(null);
	const isInView = useInView(containerRef, { once: true, amount: 'some' });

	const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
	const [failedPrimarySrc, setFailedPrimarySrc] = useState<string | null>(null);
	const [handoffDelayS, setHandoffDelayS] = useState(0);

	const activeSrc =
		fallbackSrc && failedPrimarySrc === src ? fallbackSrc : src;
	const isLoaded = loadedSrc === activeSrc;
	const shouldReveal = isLoaded && isInView;

	// If mounting during a LoadingTransition skeleton exit, defer the curtain
	// wipe briefly so it starts as the skeleton shimmer finishes fading out.
	useLayoutEffect(() => {
		if (isInsideActiveSkeletonHandoff(containerRef.current)) {
			setHandoffDelayS(SKELETON_HANDOFF_DELAY_S);
		}
	}, []);

	// Catch images already resolved from browser cache before React attached onLoad
	useEffect(() => {
		const img = imgRef.current;
		if (img && img.complete && img.naturalWidth > 0) {
			setLoadedSrc(activeSrc);
		}
	}, [activeSrc]);

	const handleLoad = (event: SyntheticEvent<HTMLImageElement, Event>) => {
		setLoadedSrc(activeSrc);
		onLoad?.(event);
	};

	const handleError = (event: SyntheticEvent<HTMLImageElement, Event>) => {
		if (fallbackSrc && activeSrc !== fallbackSrc) {
			setFailedPrimarySrc(src);
			onError?.(event);
			return;
		}
		// Never leave an errored slot permanently clipped behind the mask
		setLoadedSrc(activeSrc);
		onFinalError?.();
		onError?.(event);
	};

	const hiddenClip = getMaskClipPath(direction, false);
	const shownClip = getMaskClipPath(direction, true);
	const effectiveDelay = shouldReveal ? delay + handoffDelayS : 0;

	return (
		<div
			ref={containerRef}
			data-mask-reveal={shouldReveal ? 'revealed' : 'pending'}
			className={cn(
				'relative h-full w-full overflow-hidden bg-[var(--skeleton)]',
				wrapperClassName,
			)}
		>
			<motion.div
				initial={
					shouldReduceMotion
						? { opacity: 0 }
						: { clipPath: hiddenClip, opacity: 1 }
				}
				animate={
					shouldReduceMotion
						? { opacity: shouldReveal ? 1 : 0 }
						: {
								clipPath: shouldReveal ? shownClip : hiddenClip,
								opacity: 1,
							}
				}
				transition={{
					duration: shouldReduceMotion ? 0.16 : duration,
					delay: shouldReduceMotion ? (shouldReveal ? delay : 0) : effectiveDelay,
					ease: REVEAL_EASE,
				}}
				className="h-full w-full"
			>
				<motion.div
					initial={shouldReduceMotion ? false : { scale: scaleFrom }}
					animate={
						shouldReduceMotion
							? undefined
							: { scale: shouldReveal ? 1 : scaleFrom }
					}
					transition={{
						duration: shouldReduceMotion ? 0 : duration + 0.12,
						delay: effectiveDelay,
						ease: REVEAL_EASE,
					}}
					className="h-full w-full"
				>
					<img
						ref={imgRef}
						src={activeSrc}
						alt={alt}
						loading={loading}
						decoding={decoding}
						onLoad={handleLoad}
						onError={handleError}
						className={cn('h-full w-full object-cover', className)}
						{...imgProps}
					/>
				</motion.div>
			</motion.div>
		</div>
	);
}
