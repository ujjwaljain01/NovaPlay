import { useSearchParams } from 'react-router-dom';
import { CalendarBlankIcon, CaretDownIcon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import type { SearchType } from '../types/search.schemas';
import {
	buildUpdatedSearchParams,
	getSearchDateLabel,
	normalizeSearchDate,
	SEARCH_DATE_OPTIONS,
	SEARCH_TYPE_OPTIONS,
} from '../utils/search-filters.utils';

export function SearchFilters() {
	const [searchParams, setSearchParams] = useSearchParams();
	const activeType = (searchParams.get('type') as SearchType) || 'all';
	const activeDate = normalizeSearchDate(searchParams.get('date'));
	const activeDateLabel = getSearchDateLabel(activeDate);

	const updateParam = (key: 'type' | 'date', value: string) => {
		setSearchParams(buildUpdatedSearchParams(searchParams, key, value));
	};

	return (
		<div className="flex flex-col gap-3 border-b border-[var(--border)] pb-4 sm:flex-row sm:items-center sm:justify-between">
			<div
				className="flex flex-wrap items-center gap-1.5"
				role="group"
				aria-label="Filter by content type"
			>
				{SEARCH_TYPE_OPTIONS.map((option) => {
					const isActive = activeType === option.value;
					return (
						<button
							key={option.value}
							type="button"
							onClick={() => updateParam('type', option.value)}
							className={cn(
								'rounded-[3px] px-3.5 py-1.5 text-xs font-medium transition-colors',
								isActive
									? 'bg-[var(--accent)] text-[var(--accent-foreground)]'
									: 'bg-[var(--muted)]/60 text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]',
							)}
						>
							{option.label}
						</button>
					);
				})}
			</div>

			<DropdownMenu>
				<DropdownMenuTrigger
					render={
						<Button
							type="button"
							variant="outline"
							size="sm"
							aria-label={`Upload date: ${activeDateLabel}`}
							className="w-fit gap-2 rounded-[3px] border-[var(--border)] bg-[var(--card)] px-3.5 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--muted)]"
						/>
					}
				>
					<CalendarBlankIcon
						size={14}
						className="text-[var(--muted-foreground)]"
					/>
					<span>{activeDateLabel}</span>
					<CaretDownIcon
						size={14}
						className="text-[var(--muted-foreground)]"
					/>
				</DropdownMenuTrigger>
				<DropdownMenuContent
					align="end"
					className="w-44 rounded-[3px] border border-[var(--border)] bg-[var(--popover)] p-1 text-[var(--popover-foreground)] shadow-none"
				>
					<DropdownMenuGroup>
						<DropdownMenuLabel>Upload date</DropdownMenuLabel>
					</DropdownMenuGroup>
					<DropdownMenuSeparator />
					<DropdownMenuRadioGroup
						value={activeDate}
						onValueChange={(value) => updateParam('date', value)}
					>
						{SEARCH_DATE_OPTIONS.map((option) => (
							<DropdownMenuRadioItem
								key={option.value}
								value={option.value}
								className="cursor-pointer rounded-[3px] text-xs"
							>
								{option.label}
							</DropdownMenuRadioItem>
						))}
					</DropdownMenuRadioGroup>
				</DropdownMenuContent>
			</DropdownMenu>
		</div>
	);
}
