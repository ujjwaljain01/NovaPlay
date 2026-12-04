import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarBlankIcon, CaretDownIcon, CheckIcon } from '@/components/icons';
import { BottomSheet, BottomSheetItem } from '@/components/ui/bottom-sheet';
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
import { useIsMobile } from '@/hooks/useIsMobile';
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
	const isMobile = useIsMobile();
	const [dateSheetOpen, setDateSheetOpen] = useState(false);
	const [searchParams, setSearchParams] = useSearchParams();
	const activeType = (searchParams.get('type') as SearchType) || 'all';
	const activeDate = normalizeSearchDate(searchParams.get('date'));
	const activeDateLabel = getSearchDateLabel(activeDate);

	const updateParam = (key: 'type' | 'date', value: string) => {
		setSearchParams(buildUpdatedSearchParams(searchParams, key, value));
	};

	const dateTriggerContent = (
		<>
			<CalendarBlankIcon
				size={14}
				className="text-[var(--muted-foreground)]"
				aria-hidden="true"
			/>
			<span>{activeDateLabel}</span>
			<CaretDownIcon
				size={14}
				className="text-[var(--muted-foreground)]"
				aria-hidden="true"
			/>
		</>
	);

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
							aria-pressed={isActive}
							onClick={() => updateParam('type', option.value)}
							className={cn(
								'min-h-11 rounded-[3px] px-3.5 py-1.5 text-xs font-medium transition-colors lg:min-h-8',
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

			{isMobile ? (
				<>
					<Button
						type="button"
						variant="outline"
						size="sm"
						aria-label={`Upload date: ${activeDateLabel}`}
						aria-expanded={dateSheetOpen}
						aria-haspopup="dialog"
						onClick={() => setDateSheetOpen(true)}
						className="min-h-11 w-fit gap-2 rounded-[3px] border-[var(--border)] bg-[var(--card)] px-3.5 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--muted)]"
					>
						{dateTriggerContent}
					</Button>

					<BottomSheet
						open={dateSheetOpen}
						onOpenChange={setDateSheetOpen}
						title="Upload date"
						description="Filter search results by when they were published"
					>
						<div role="menu" aria-label="Upload date options" className="space-y-1">
							{SEARCH_DATE_OPTIONS.map((option) => {
								const isActive = activeDate === option.value;
								return (
									<BottomSheetItem
										key={option.value}
										role="menuitemradio"
										aria-checked={isActive}
										active={isActive}
										onClick={() => {
											updateParam('date', option.value);
											setDateSheetOpen(false);
										}}
									>
										<span className="flex-1">{option.label}</span>
										{isActive && (
											<CheckIcon
												size={18}
												weight="fill"
												className="text-foreground"
												aria-hidden="true"
											/>
										)}
									</BottomSheetItem>
								);
							})}
						</div>
					</BottomSheet>
				</>
			) : (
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
						{dateTriggerContent}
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
			)}
		</div>
	);
}
