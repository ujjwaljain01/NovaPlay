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
			pressed={selected}
			onPressedChange={() => onSelect(filterId)}
			variant="outline"
			className={cn(
				'min-h-11 shrink-0 whitespace-nowrap px-4 text-sm font-medium sm:h-9 sm:min-h-0 [@media(pointer:coarse)]:min-h-11',
				selected
					? 'border-foreground bg-foreground font-semibold text-background hover:bg-foreground/90 hover:text-background'
					: 'border-border bg-muted/60 text-foreground hover:bg-muted hover:text-foreground',
			)}
		>
			{label}
		</Toggle>
	);
}
