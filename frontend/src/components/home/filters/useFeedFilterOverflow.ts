import { useCallback, useEffect, useState, type RefObject } from 'react';

interface OverflowState {
	canScrollLeft: boolean;
	canScrollRight: boolean;
	refresh: () => void;
	scrollByPills: (direction: -1 | 1) => void;
}

export function useFeedFilterOverflow(
	viewportRef: RefObject<HTMLDivElement | null>,
	itemsRef: RefObject<HTMLDivElement | null>,
): OverflowState {
	const [canScrollLeft, setCanScrollLeft] = useState(false);
	const [canScrollRight, setCanScrollRight] = useState(false);

	const refresh = useCallback(() => {
		const viewport = viewportRef.current;
		if (!viewport) return;
		setCanScrollLeft(viewport.scrollLeft > 0);
		setCanScrollRight(
			viewport.scrollLeft + viewport.clientWidth < viewport.scrollWidth - 1,
		);
	}, [viewportRef]);

	const scrollByPills = useCallback((direction: -1 | 1) => {
		const viewport = viewportRef.current;
		const items = itemsRef.current;
		if (!viewport || !items) return;
		const first = items.children.item(0) as HTMLElement | null;
		const second = items.children.item(1) as HTMLElement | null;
		const distance = (first?.getBoundingClientRect().width ?? 0) +
			(second?.getBoundingClientRect().width ?? 0) + 16;
		viewport.scrollBy({ left: direction * distance, behavior: 'smooth' });
	}, [itemsRef, viewportRef]);

	useEffect(() => {
		const viewport = viewportRef.current;
		if (!viewport) return;
		refresh();
		viewport.addEventListener('scroll', refresh, { passive: true });
		window.addEventListener('resize', refresh);
		const observer = new ResizeObserver(refresh);
		observer.observe(viewport);
		if (itemsRef.current) observer.observe(itemsRef.current);
		return () => {
			viewport.removeEventListener('scroll', refresh);
			window.removeEventListener('resize', refresh);
			observer.disconnect();
		};
	}, [itemsRef, refresh, viewportRef]);

	return { canScrollLeft, canScrollRight, refresh, scrollByPills };
}
