import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HashIcon, MagnifyingGlassIcon, UsersIcon, VideoCameraIcon } from '@/components/icons';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useSearchResults } from '@/features/search/hooks/useSearchResults';
import { cn } from '@/lib/utils';

interface CommandItem {
	id: string;
	label: string;
	description?: string;
	route: string;
}

interface CommandGroup {
	label: string;
	icon: React.ReactNode;
	items: CommandItem[];
	isLoading?: boolean;
}

function useDebouncedValue(value: string, delayMs: number) {
	const [debounced, setDebounced] = useState(value);

	useEffect(() => {
		const timeout = window.setTimeout(() => setDebounced(value), delayMs);
		return () => window.clearTimeout(timeout);
	}, [value, delayMs]);

	return debounced;
}

function extractHashtags(value: string) {
	return [...value.matchAll(/(?:^|[\s(])#([a-zA-Z0-9_]{1,50})/g)].map(
		(match) => `#${match[1].toLowerCase()}`,
	);
}

export function CommandSearchDialog() {
	const navigate = useNavigate();
	const [open, setOpen] = useState(false);
	const [query, setQuery] = useState('');
	const [activeIndex, setActiveIndex] = useState(0);
	const inputRef = useRef<HTMLInputElement>(null);
	const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
	const restoreFocusRef = useRef<HTMLElement | null>(null);
	const debouncedQuery = useDebouncedValue(query.trim(), 180);
	const searchTag = debouncedQuery.replace(/^#+/, '').trim();

	const videoQuery = useSearchResults(
		{ q: debouncedQuery.replace(/^#+/, ''), type: 'video', page: 1, limit: 4 },
		{ enabled: open && debouncedQuery.length > 0 },
	);
	const creatorQuery = useSearchResults(
		{ q: debouncedQuery.replace(/^#+/, ''), type: 'channel', page: 1, limit: 4 },
		{ enabled: open && debouncedQuery.length > 0 },
	);
	const hashtagQuery = useSearchResults(
		{ q: '', tag: searchTag, type: 'all', page: 1, limit: 8 },
		{ enabled: open && searchTag.length > 0 },
	);

	const groups = useMemo<CommandGroup[]>(() => {
		const videos = (videoQuery.data?.results ?? [])
			.filter((result) => result.contentType === 'video')
			.map((result) => ({
				id: result._id,
				label: result.title,
				description: result.owner.fullName,
				route: `/watch/${result._id}`,
			}));

		const creators = (creatorQuery.data?.results ?? [])
			.filter((result) => result.contentType === 'channel')
			.map((result) => ({
				id: result._id,
				label: result.fullName,
				description: `@${result.username}`,
				route: `/channel/${result.username}`,
			}));

		const matchingTags = new Set<string>();
		for (const result of hashtagQuery.data?.results ?? []) {
			const tags = result.contentType === 'video'
				? extractHashtags(`${result.title} ${result.description}`)
				: result.contentType === 'tweet'
					? result.hashtags.map((tag) => `#${tag.replace(/^#+/, '').toLowerCase()}`)
					: [];
			for (const tag of tags) {
				if (tag.toLowerCase().includes(`#${searchTag.toLowerCase()}`)) {
					matchingTags.add(tag);
				}
			}
		}
		if (debouncedQuery.startsWith('#')) {
			matchingTags.add(`#${searchTag.toLowerCase()}`);
		}
		const hashtags = Array.from(matchingTags).slice(0, 5).map((tag) => ({
			id: tag,
			label: tag,
			description: 'Explore videos and posts',
			route: `/search?tag=${encodeURIComponent(tag.slice(1))}`,
		}));

		return [
			{ label: 'Videos', icon: <VideoCameraIcon size={16} />, items: videos, isLoading: videoQuery.isLoading },
			{ label: 'Creators', icon: <UsersIcon size={16} />, items: creators, isLoading: creatorQuery.isLoading },
			{ label: '#Hashtags', icon: <HashIcon size={16} />, items: hashtags, isLoading: hashtagQuery.isLoading },
		];
	}, [
		videoQuery.data,
		videoQuery.isLoading,
		creatorQuery.data,
		creatorQuery.isLoading,
		hashtagQuery.data,
		hashtagQuery.isLoading,
		debouncedQuery,
		searchTag,
	]);

	const flatItems = useMemo(
		() => groups.flatMap((group) => group.items),
		[groups],
	);
	const boundedActiveIndex = Math.min(
		activeIndex,
		Math.max(0, flatItems.length - 1),
	);

	const openSearch = useCallback(() => {
		restoreFocusRef.current = document.activeElement instanceof HTMLElement
			? document.activeElement
			: null;
		setOpen(true);
	}, []);

	useEffect(() => {
		const onShortcut = (event: KeyboardEvent) => {
			if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
				event.preventDefault();
				openSearch();
			}
		};
		window.addEventListener('keydown', onShortcut);
		return () => window.removeEventListener('keydown', onShortcut);
	}, [openSearch]);

	useEffect(() => {
		if (!open) return;
		itemRefs.current[boundedActiveIndex]?.scrollIntoView({ block: 'nearest' });
	}, [open, boundedActiveIndex, flatItems.length]);

	const closeSearch = useCallback((nextOpen: boolean) => {
		setOpen(nextOpen);
		if (!nextOpen) {
			window.setTimeout(() => restoreFocusRef.current?.focus(), 0);
		}
	}, []);

	const selectItem = useCallback((item: CommandItem) => {
		closeSearch(false);
		setQuery('');
		navigate(item.route);
	}, [closeSearch, navigate]);

	const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
		if (event.key === 'ArrowDown' && flatItems.length > 0) {
			event.preventDefault();
			setActiveIndex((index) => (index + 1) % flatItems.length);
		} else if (event.key === 'ArrowUp' && flatItems.length > 0) {
			event.preventDefault();
			setActiveIndex((index) => (index - 1 + flatItems.length) % flatItems.length);
		} else if (event.key === 'Enter' && flatItems[boundedActiveIndex]) {
			if (
				event.target instanceof HTMLElement &&
				event.target.getAttribute('role') === 'option'
			) {
				return;
			}
			event.preventDefault();
			selectItem(flatItems[boundedActiveIndex]);
		}
	};

	return (
		<Dialog open={open} onOpenChange={closeSearch}>
			<DialogContent
				showCloseButton={false}
				onKeyDown={handleKeyDown}
				className="max-w-[640px] gap-0 overflow-hidden p-0"
			>
				<div className="flex items-center gap-3 border-b border-border px-4">
					<MagnifyingGlassIcon size={18} className="shrink-0 text-muted-foreground" />
					<Input
						ref={inputRef}
						autoFocus
						value={query}
						onChange={(event) => {
							setQuery(event.target.value);
							setActiveIndex(0);
						}}
						placeholder="Search videos, creators, and hashtags"
						aria-label="Command search"
						aria-controls="command-search-results"
						aria-activedescendant={flatItems[boundedActiveIndex] ? `command-search-item-${boundedActiveIndex}` : undefined}
						className="h-14 border-0 bg-transparent px-0 text-base shadow-none focus-visible:border-transparent focus-visible:ring-0"
					/>
					<kbd className="shortcut-keycap rounded-[2px] border border-border px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">Esc</kbd>
				</div>
				<div id="command-search-results" role="listbox" aria-label="Search suggestions" className="max-h-[min(65vh,520px)] overflow-y-auto p-2">
					{query.trim().length === 0 ? (
						<p className="px-3 py-8 text-center text-sm text-muted-foreground">
							Type to search videos, creators, and #hashtags.
						</p>
					) : (
						<div className="space-y-2">
							{groups.map((group) => {
								const groupStart = groups
									.slice(0, groups.indexOf(group))
									.reduce((total, item) => total + item.items.length, 0);
								return (
									<section key={group.label} role="group" aria-label={group.label}>
										<h2 className="flex items-center gap-2 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
											{group.icon}{group.label}
										</h2>
										{group.isLoading ? (
											<div className="space-y-1 px-1 pb-1">
												<Skeleton className="h-10 w-full" />
												<Skeleton className="h-10 w-full" />
											</div>
										) : group.items.length > 0 ? (
											<div className="space-y-1">
												{group.items.map((item, index) => {
													const itemIndex = groupStart + index;
													return (
													<Button
															key={item.id}
															ref={(node) => { itemRefs.current[itemIndex] = node; }}
															type="button"
															role="option"
														id={`command-search-item-${itemIndex}`}
															aria-selected={boundedActiveIndex === itemIndex}
															onMouseMove={() => setActiveIndex(itemIndex)}
															onClick={() => selectItem(item)}
														variant="ghost"
														className={cn(
															'flex h-auto w-full items-center justify-between gap-3 rounded-[3px] px-3 py-2 text-left transition-colors',
															boundedActiveIndex === itemIndex
																? 'bg-[var(--video-card-hover)] text-foreground'
																: 'text-foreground hover:bg-[var(--video-card-hover)]',
														)}
														>
															<span className="truncate text-sm font-medium">{item.label}</span>
															{item.description ? <span className="truncate text-xs text-muted-foreground">{item.description}</span> : null}
													</Button>
													);
												})}
											</div>
										) : (
											<p className="px-3 pb-2 text-xs text-muted-foreground">No {group.label.toLowerCase()} found.</p>
										)}
									</section>
								);
							})}
						</div>
					)}
				</div>
				<div className="flex items-center justify-between border-t border-border px-4 py-2 text-xs text-muted-foreground">
					<DialogDescription>Navigate with ↑ ↓ and Enter</DialogDescription>
					<DialogTitle className="sr-only">Command search</DialogTitle>
					<span>NovaPlay Search</span>
				</div>
			</DialogContent>
		</Dialog>
	);
}
