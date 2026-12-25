import { useEffect, useRef, useState } from 'react';
import { CaretDownIcon, CaretUpIcon } from '@/components/icons';
import { HashtagText } from '@/components/common/HashtagText';
import { cn } from '@/lib/utils';

export interface ExpandableDescriptionProps {
	text: string;
	emptyText?: string;
	renderHashtags?: boolean;
	className?: string;
	textClassName?: string;
	buttonClassName?: string;
}

/**
 * Displays up to two lines of description text and reveals a "...more" /
 * "Show less" toggle only when the text actually overflows two lines.
 *
 * Note: Avoid overriding `display` directly on the clamped `<p>` (e.g. via
 * `sm:block`), as that disables `-webkit-box` line clamping. Wrap this
 * component instead when toggling responsive visibility.
 */
export function ExpandableDescription({
	text,
	emptyText,
	renderHashtags = false,
	className,
	textClassName,
	buttonClassName,
}: ExpandableDescriptionProps) {
	const [expanded, setExpanded] = useState(false);
	const [canExpand, setCanExpand] = useState(false);
	const textRef = useRef<HTMLParagraphElement | null>(null);

	useEffect(() => {
		const el = textRef.current;
		if (!el || expanded) return;

		const measureOverflow = () => {
			if (!textRef.current) return;
			setCanExpand(
				textRef.current.scrollHeight > textRef.current.clientHeight + 1,
			);
		};

		const frameId = window.requestAnimationFrame(measureOverflow);
		if (typeof ResizeObserver === 'undefined') {
			return () => {
				window.cancelAnimationFrame(frameId);
			};
		}

		const observer = new ResizeObserver(measureOverflow);
		observer.observe(el);
		return () => {
			window.cancelAnimationFrame(frameId);
			observer.disconnect();
		};
	}, [text, expanded]);

	if (!text && !emptyText) {
		return null;
	}

	return (
		<div className={cn('min-w-0', className)}>
			<p
				ref={textRef}
				className={cn(
					'whitespace-pre-line break-words leading-relaxed',
					!expanded && 'line-clamp-2',
					textClassName,
				)}
			>
				{text ? (
					renderHashtags ? (
						<HashtagText text={text} />
					) : (
						text
					)
				) : (
					emptyText
				)}
			</p>

			{text && (canExpand || expanded) ? (
				<button
					type="button"
					data-no-swipe="true"
					aria-expanded={expanded}
					onClick={() => setExpanded((prev) => !prev)}
					className={cn(
						'mt-1 inline-flex cursor-pointer items-center gap-1 rounded-[2px] text-xs font-bold text-[var(--foreground)] transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]',
						buttonClassName,
					)}
				>
					{expanded ? (
						<>
							<span>Show less</span>
							<CaretUpIcon size={14} aria-hidden="true" />
						</>
					) : (
						<>
							<span>...more</span>
							<CaretDownIcon size={14} aria-hidden="true" />
						</>
					)}
				</button>
			) : null}
		</div>
	);
}
