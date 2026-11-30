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
				'h-9 shrink-0 whitespace-nowrap rounded-[3px] border px-3.5 text-sm font-medium transition-colors duration-200 active:scale-[0.98]',
				selected
					? 'border-border bg-[var(--accent)] font-semibold text-[var(--foreground)] hover:bg-[var(--accent)] hover:text-[var(--foreground)] aria-pressed:bg-[var(--accent)] aria-pressed:text-[var(--foreground)] data-[pressed]:bg-[var(--accent)] data-[pressed]:text-[var(--foreground)]'
					: 'border-[var(--border)] bg-[var(--muted)]/60 text-[var(--foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]',
			)}
		>
			{label}
		</Toggle>
	);
}
