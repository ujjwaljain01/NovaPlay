import { ArrowUpRightIcon, ChatCircleIcon, HashIcon, PlaylistIcon, UsersIcon, VideoCameraIcon } from '@/components/icons';
import type { Icon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { NavbarSearchGroup, NavbarSearchSuggestion } from '@/features/search/utils/navbar-search.utils';
import type { SearchDate, SearchType } from '@/features/search/types/search.schemas';
import { SEARCH_DATE_OPTIONS, SEARCH_TYPE_OPTIONS } from '@/features/search/utils/search-filters.utils';
import { cn } from '@/lib/utils';

export type NavbarSearchDropdownStatus = 'idle' | 'loading' | 'success' | 'error';

export interface NavbarSearchDropdownProps {
	listId: string;
	query: string;
	type: SearchType;
	date: SearchDate;
	groups: NavbarSearchGroup[];
	status: NavbarSearchDropdownStatus;
	activeIndex: number;
	error?: unknown;
	onTypeChange: (type: SearchType) => void;
	onDateChange: (date: SearchDate) => void;
	onActiveIndexChange: (index: number) => void;
	onSelect: (suggestion: NavbarSearchSuggestion) => void;
	onRetry: () => void;
	onShowAllResults: () => void;
	className?: string;
}

const GROUP_ICONS: Record<NavbarSearchGroup['key'], Icon> = {
	video: VideoCameraIcon,
	tweet: ChatCircleIcon,
	channel: UsersIcon,
	playlist: PlaylistIcon,
	hashtag: HashIcon,
};

function getErrorMessage(error: unknown): string {
	return error instanceof Error && error.message
		? error.message
		: 'Could not fetch suggestions. Please try again.';
}

export function NavbarSearchDropdown({
	listId,
	query,
	type,
	date,
	groups,
	status,
	activeIndex,
	error,
	onTypeChange,
	onDateChange,
	onActiveIndexChange,
	onSelect,
	onRetry,
	onShowAllResults,
	className,
}: NavbarSearchDropdownProps) {
	const suggestions = groups.flatMap((group) => group.items);
	const sections = groups.map((group, index) => ({
		...group,
		GroupIcon: GROUP_ICONS[group.key],
		groupStart: groups
			.slice(0, index)
			.reduce((count, previousGroup) => count + previousGroup.items.length, 0),
	}));
	const hasResults = suggestions.length > 0;
	const trimmedQuery = query.trim();

	return (
		<div
			className={cn(
				'absolute top-[calc(100%+0.5rem)] left-0 z-70 flex max-h-[min(75vh,600px)] w-full flex-col overflow-hidden rounded-[3px] border border-border bg-popover text-popover-foreground',
				className,
			)}
			data-navbar-search-dropdown="true"
		>
			<div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2.5">
				<div
					className="flex min-w-0 flex-1 gap-1 overflow-x-auto"
					role="group"
					aria-label="Filter by content type"
				>
					{SEARCH_TYPE_OPTIONS.map((option) => (
						<button
							key={option.value}
							type="button"
							aria-pressed={type === option.value}
							onClick={() => onTypeChange(option.value)}
							className={cn(
								'shrink-0 rounded-[3px] px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
								type === option.value
									? 'bg-accent text-accent-foreground'
									: 'text-muted-foreground hover:bg-muted hover:text-foreground',
							)}
						>
							{option.label}
						</button>
					))}
				</div>

				<label className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
					<span>Upload date</span>
					<select
						aria-label="Filter by upload date"
						value={date}
						onChange={(event) => onDateChange(event.target.value as SearchDate)}
						className="h-8 max-w-32 rounded-[3px] border border-border bg-background px-2 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						{SEARCH_DATE_OPTIONS.map((option) => (
							<option key={option.value} value={option.value}>
								{option.label}
							</option>
						))}
					</select>
				</label>
			</div>

			<div
				id={listId}
				role="listbox"
				aria-label="Search suggestions"
				aria-busy={status === 'loading'}
				className="min-h-0 flex-1 overflow-y-auto p-2"
			>
				{status === 'idle' ? (
					<p className="px-3 py-7 text-center text-sm text-muted-foreground">
						Search videos, posts, channels, playlists, and hashtags.
					</p>
				) : null}

				{status === 'loading' ? (
					<div className="space-y-2 p-1" role="status" aria-label="Searching">
						<Skeleton className="h-10 w-full" />
						<Skeleton className="h-10 w-full" />
						<Skeleton className="h-10 w-4/5" />
					</div>
				) : null}

				{status === 'error' ? (
					<div className="flex flex-col items-center gap-2 px-4 py-6 text-center" role="alert">
						<p className="text-sm text-foreground">Search suggestions failed</p>
						<p className="text-xs text-muted-foreground">{getErrorMessage(error)}</p>
						<Button type="button" size="sm" variant="outline" onClick={onRetry}>
							Retry
						</Button>
					</div>
				) : null}

				{status === 'success' && !hasResults ? (
					<p className="px-3 py-7 text-center text-sm text-muted-foreground">
						No results found for “{trimmedQuery}”.
					</p>
				) : null}

				{status === 'success' && hasResults ? (
					<div className="space-y-2">
						{sections.map((group) => {
							if (group.items.length === 0) return null;
							return (
								<section key={group.key} role="group" aria-label={group.label}>
									<h2 className="flex items-center gap-2 px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
										<group.GroupIcon size={14} aria-hidden="true" />
										{group.label}
									</h2>
									<div className="space-y-0.5">
										{group.items.map((item, index) => {
											const suggestionIndex = group.groupStart + index;
											return (
												<Button
													key={item.id}
													type="button"
													role="option"
													id={`${listId}-item-${suggestionIndex}`}
													aria-selected={activeIndex === suggestionIndex}
													tabIndex={-1}
													onMouseMove={() => onActiveIndexChange(suggestionIndex)}
													onClick={() => onSelect(item)}
													variant="ghost"
													className={cn(
														'flex h-auto w-full items-center justify-between gap-3 rounded-[3px] px-3 py-2 text-left transition-colors',
														activeIndex === suggestionIndex
															? 'bg-accent text-accent-foreground'
															: 'text-foreground hover:bg-muted',
													)}
												>
													<span className="min-w-0 flex-1 truncate text-sm font-medium">{item.label}</span>
													{item.description ? (
														<span className="max-w-[40%] truncate text-xs text-muted-foreground">{item.description}</span>
													) : null}
												</Button>
											);
										})}
									</div>
								</section>
							);
						})}
					</div>
				) : null}
			</div>

			{trimmedQuery ? (
				<div className="border-t border-border px-2 py-1.5">
					<Button
						type="button"
						variant="ghost"
						className="flex h-9 w-full justify-between rounded-[3px] px-3 text-left text-sm"
						onClick={onShowAllResults}
					>
						<span className="truncate">See all results for “{trimmedQuery}”</span>
						<ArrowUpRightIcon size={16} className="shrink-0 text-muted-foreground" aria-hidden="true" />
					</Button>
					<p className="px-3 pt-1 text-center text-[11px] text-muted-foreground">
						Use Arrow Up and Arrow Down to navigate, Enter to select, Esc to close.
					</p>
				</div>
			) : null}
		</div>
	);
}
