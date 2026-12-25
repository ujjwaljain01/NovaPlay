import { useLayoutEffect, type RefObject } from 'react';
import {
	measureElementRect,
	useCardExpandStore,
	type CardExpandKind,
} from '@/store/card-expand.store';

/**
 * Registers a destination element on a watch/detail page so an in-flight
 * card-expand transition morphs directly into the element's exact viewport rect.
 *
 * Returns `true` while the overlay clone is covering this slot (hide the real
 * element briefly to avoid double-image flicker).
 */
export function useCardExpandTarget(
	kind: CardExpandKind,
	id: string | undefined,
	ref: RefObject<HTMLElement | null>,
	isReady: boolean = true,
): boolean {
	const active = useCardExpandStore((s) => s.active);
	const setTargetRect = useCardExpandStore((s) => s.setTargetRect);

	const isMatching = Boolean(active && id && active.kind === kind && active.id === id);
	const isMaskingTarget = isMatching && active?.phase !== 'settling';

	useLayoutEffect(() => {
		if (!isMatching || !id || !active || active.phase !== 'captured') return;

		let cancelled = false;
		let rafId: number | null = null;
		let attempts = 0;

		const attemptMeasure = () => {
			if (cancelled) return;
			const el = ref.current;
			// Wait a frame if ScrollManager hasn't snapped to top yet (max ~6 frames)
			if (!el || (window.scrollY > 4 && attempts < 6)) {
				attempts += 1;
				rafId = window.requestAnimationFrame(attemptMeasure);
				return;
			}
			const rect = measureElementRect(el, 4);
			if (rect.width >= 8 && rect.height >= 8) {
				setTargetRect(kind, id, rect);
			}
		};

		attemptMeasure();

		return () => {
			cancelled = true;
			if (rafId !== null) {
				window.cancelAnimationFrame(rafId);
			}
		};
	}, [active, id, isMatching, isReady, kind, ref, setTargetRect]);

	return isMaskingTarget;
}
