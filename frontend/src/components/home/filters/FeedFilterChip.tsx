import { Toggle } from '@/components/ui/toggle';
import { cn } from '@/lib/utils';
import type { FeedFilterId } from '@/data/feed-filters';

interface FeedFilterChipProps {
	label: string;
	filterId: FeedFilterId;
	selected: boolean;
	onSelect: (id: FeedFilterId) => void;
}

export function FeedFilterChip({
	label,
	filterId,
	selected,
	onSelect,
}: FeedFilterChipProps) {
	return (
		<Toggle
			data-feed-filter={filterId}
			aria-pressed={selected}
			pressed={selected}
			onPressedChange={() => onSelect(filterId)}
			className={cn(
				'h-9 shrink-0 whitespace-nowrap rounded-lg border px-3.5 text-sm font-medium transition-colors duration-150 active:scale-95',
				selected
					? 'border-[var(--primary)] bg-[var(--primary)] font-semibold text-[var(--primary-foreground)] hover:bg-[var(--primary)] hover:text-[var(--primary-foreground)] aria-pressed:bg-[var(--primary)] aria-pressed:text-[var(--primary-foreground)] data-[pressed]:bg-[var(--primary)] data-[pressed]:text-[var(--primary-foreground)]'
					: 'border-[var(--border)] bg-[var(--muted)]/60 text-[var(--foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]',
			)}
		>
			{label}
		</Toggle>
	);
}
