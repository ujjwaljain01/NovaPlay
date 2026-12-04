import { CaretLeftIcon, CaretRightIcon } from '@/components/icons';
import { useEffect, useRef } from 'react';
import { feedFilters, type FeedFilterId } from '@/data/feed-filters';
import { FeedFilterChip } from './FeedFilterChip';
import { useFeedFilterOverflow } from './useFeedFilterOverflow';

interface FeedFiltersProps {
	selected: FeedFilterId;
	onSelect: (id: FeedFilterId) => void;
}

export function FeedFilters({ selected, onSelect }: FeedFiltersProps) {
	const viewportRef = useRef<HTMLDivElement>(null);
	const itemsRef = useRef<HTMLDivElement>(null);
	const { canScrollLeft, canScrollRight, scrollByPills } = useFeedFilterOverflow(viewportRef, itemsRef);
	useEffect(() => {
		requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-feed-filter="${selected}"]`)?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }));
	}, [selected]);

	return (
		<div className="sticky top-[calc(4rem+env(safe-area-inset-top))] z-20 -mx-6 bg-[var(--background)] pt-2 pb-3 xl:-mx-8">
			<div className="relative">
				{canScrollLeft && <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 z-10 w-12 bg-gradient-to-r from-[var(--background)] via-[var(--background)]/90 to-transparent" />}
				{canScrollRight && <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12 bg-gradient-to-l from-[var(--background)] via-[var(--background)]/90 to-transparent" />}
				<div ref={viewportRef} className="scrollbar-hidden w-full overflow-x-auto overscroll-x-contain">
					<div ref={itemsRef} className="flex min-w-max flex-nowrap items-center gap-3 px-6 xl:px-8">
						{feedFilters.map((filter) => <FeedFilterChip key={filter.id} filterId={filter.id} label={filter.label} selected={selected === filter.id} onSelect={(id) => {
							onSelect(id);
							requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-feed-filter="${id}"]`)?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }));
						}} />)}
					</div>
				</div>
				{canScrollLeft && <button type="button" aria-label="Scroll filters left" onClick={() => scrollByPills(-1)} className="absolute left-1 top-1/2 z-20 flex size-11 -translate-y-1/2 items-center justify-center rounded-[3px] border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] shadow-none transition-colors hover:bg-[var(--muted)] sm:size-8"><CaretLeftIcon size={18} /></button>}
				{canScrollRight && <button type="button" aria-label="Scroll filters right" onClick={() => scrollByPills(1)} className="absolute right-1 top-1/2 z-20 flex size-11 -translate-y-1/2 items-center justify-center rounded-[3px] border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] shadow-none transition-colors hover:bg-[var(--muted)] sm:size-8"><CaretRightIcon size={18} /></button>}
			</div>
		</div>
	);
}
