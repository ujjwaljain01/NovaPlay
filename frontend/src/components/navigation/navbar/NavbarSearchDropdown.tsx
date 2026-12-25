import { LoadingTransition } from '@/components/common/LoadingTransition';
import { ArrowUpRightIcon, ChatCircleIcon, HashIcon, PlaylistIcon, UsersIcon, VideoCameraIcon } from '@/components/icons';
import type { Icon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { NavbarSearchGroup, NavbarSearchSuggestion } from '@/features/search/utils/navbar-search.utils';
import { cn } from '@/lib/utils';

export type NavbarSearchDropdownStatus = 'idle' | 'loading' | 'success' | 'error';

export interface NavbarSearchDropdownProps {
	listId: string;
	query: string;
	groups: NavbarSearchGroup[];
	status: NavbarSearchDropdownStatus;
	activeIndex: number;
	error?: unknown;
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
	groups,
	status,
	activeIndex,
	error,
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
				) : (
					<LoadingTransition
						isLoading={status === 'loading'}
						ariaLabel="Searching"
						loader={
							<div className="space-y-2 p-1" role="status" aria-busy="true" aria-label="Searching">
								<Skeleton className="h-10 w-full" />
								<Skeleton className="h-10 w-full" />
								<Skeleton className="h-10 w-4/5" />
							</div>
						}
					>
						{status === 'error' ? (
							<div className="flex flex-col items-center gap-2 px-4 py-6 text-center" role="alert">
								<p className="text-sm text-foreground">Search suggestions failed</p>
								<p className="text-xs text-muted-foreground">{getErrorMessage(error)}</p>
								<Button type="button" size="sm" variant="outline" onClick={onRetry} className="min-h-11 px-4 md:min-h-0">
									Retry
								</Button>
							</div>
						) : !hasResults ? (
							<p className="px-3 py-7 text-center text-sm text-muted-foreground">
								No results found for “{trimmedQuery}”.
							</p>
						) : (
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
																'flex h-auto min-h-11 w-full items-center justify-between gap-3 rounded-[3px] px-3 py-2.5 text-left transition-colors md:min-h-0 md:py-2',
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
						)}
					</LoadingTransition>
				)}
			</div>

			{trimmedQuery ? (
				<div className="border-t border-border px-2 py-1.5">
					<Button
						type="button"
						variant="ghost"
						className="flex min-h-11 w-full justify-between rounded-[3px] px-3 text-left text-sm md:h-9 md:min-h-0"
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
