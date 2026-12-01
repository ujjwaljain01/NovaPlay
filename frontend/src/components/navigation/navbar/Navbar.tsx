import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useIsFetching } from '@tanstack/react-query';
import { ArrowLeftIcon, MenuIcon } from '@/components/icons';
import { LogoLoader } from '@/components/common/LogoLoader';
import { ThemeToggle } from '@/components/theme';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/features/auth/auth.store';
import { useToggleAppSidebar } from '@/hooks/useToggleAppSidebar';
import { ROUTES } from '@/routes/route-paths';
import { CreateButton } from './CreateButton';
import { NavbarSearchBar } from './NavbarSearchBar';
import { NavbarSearchDropdown } from './NavbarSearchDropdown';
import { SearchButton } from './SearchButton';
import {
	getNextNavbarSearchActiveIndex,
	getSyncedSearchInputValue,
} from './navbar-search.utils';
import { useNavbarSearch } from '@/features/search/hooks/useNavbarSearch';
import type { SearchDate, SearchType } from '@/features/search/types/search.schemas';
import { SearchTypeSchema } from '@/features/search/types/search.schemas';
import {
	buildNavbarSearchRoute,
	type NavbarSearchSuggestion,
} from '@/features/search/utils/navbar-search.utils';
import { normalizeSearchDate } from '@/features/search/utils/search-filters.utils';
import { UserMenu } from './UserMenu';

export function Navbar() {
	const navigate = useNavigate();
	const location = useLocation();
	const [searchParams, setSearchParams] = useSearchParams();
	const urlQ = searchParams.get('q');
	const urlTag = searchParams.get('tag');
	const parsedUrlType = SearchTypeSchema.safeParse(searchParams.get('type'));
	const urlType: SearchType = parsedUrlType.success ? parsedUrlType.data : 'all';
	const urlDate = normalizeSearchDate(searchParams.get('date'));

	const [searchQuery, setSearchQuery] = useState(
		() =>
			getSyncedSearchInputValue(location.pathname, urlQ, ROUTES.SEARCH, urlTag) ??
			'',
	);
	const [prevSyncKey, setPrevSyncKey] = useState(
		`${location.pathname}:${urlQ ?? ''}:${urlTag ?? ''}:${searchParams.get('type') ?? ''}:${searchParams.get('date') ?? ''}`,
	);
	const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
	const [dropdownOpen, setDropdownOpen] = useState(false);
	const [activeIndex, setActiveIndex] = useState(-1);
	const [localFilters, setLocalFilters] = useState<{
		type: SearchType;
		date: SearchDate;
	}>(() =>
		location.pathname === ROUTES.SEARCH
			? { type: urlType, date: urlDate }
			: { type: 'all', date: 'anytime' },
	);

	const desktopInputRef = useRef<HTMLInputElement | null>(null);
	const mobileInputRef = useRef<HTMLInputElement | null>(null);
	const mobileSearchButtonRef = useRef<HTMLButtonElement | null>(null);

	useEffect(() => {
		if (!mobileSearchOpen) return;
		const frameId = window.requestAnimationFrame(() => mobileInputRef.current?.focus());
		return () => window.cancelAnimationFrame(frameId);
	}, [mobileSearchOpen]);

	useEffect(() => {
		const onShortcut = (event: globalThis.KeyboardEvent) => {
			if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') {
				return;
			}

			event.preventDefault();
			setActiveIndex(-1);
			setDropdownOpen(true);
			if (desktopInputRef.current?.getClientRects().length) {
				setMobileSearchOpen(false);
				desktopInputRef.current.focus();
			} else {
				setMobileSearchOpen(true);
			}
		};

		window.addEventListener('keydown', onShortcut);
		return () => window.removeEventListener('keydown', onShortcut);
	}, []);

	const syncKey = `${location.pathname}:${urlQ ?? ''}:${urlTag ?? ''}:${searchParams.get('type') ?? ''}:${searchParams.get('date') ?? ''}`;
	if (syncKey !== prevSyncKey) {
		setPrevSyncKey(syncKey);
		const synced = getSyncedSearchInputValue(
			location.pathname,
			urlQ,
			ROUTES.SEARCH,
			urlTag,
		);
		if (synced !== null) {
			setSearchQuery(synced);
		}
		if (location.pathname === ROUTES.SEARCH) {
			setLocalFilters({ type: urlType, date: urlDate });
		}
	}

	const activeType = location.pathname === ROUTES.SEARCH ? urlType : localFilters.type;
	const activeDate = location.pathname === ROUTES.SEARCH ? urlDate : localFilters.date;
	const { groups, status, error, retry } = useNavbarSearch({
		query: searchQuery,
		type: activeType,
		date: activeDate,
		enabled: dropdownOpen,
	});
	const suggestions = groups.flatMap((group) => group.items);
	const selectedIndex = activeIndex >= 0 && suggestions.length > 0
		? Math.min(activeIndex, suggestions.length - 1)
		: -1;

	const handleSidebarToggle = useToggleAppSidebar();
	const { isAuthenticated } = useAuthStore();
	const isFetching = useIsFetching();

	const updateFilter = (key: 'type' | 'date', value: SearchType | SearchDate) => {
		setActiveIndex(-1);
		setDropdownOpen(true);
		if (location.pathname === ROUTES.SEARCH) {
			const next = new URLSearchParams(searchParams);
			const trimmedQuery = searchQuery.trim();
			if (trimmedQuery) {
				next.set('q', trimmedQuery);
				next.delete('tag');
			} else {
				next.delete('q');
			}
			next.set(key, value);
			next.delete('page');
			setSearchParams(next);
		} else {
			setLocalFilters((current) => ({ ...current, [key]: value }));
		}
	};

	const handleSearchChange = (value: string) => {
		setSearchQuery(value);
		setActiveIndex(-1);
		setDropdownOpen(true);
	};

	const submitSearch = () => {
		const targetRoute = buildNavbarSearchRoute(searchQuery, activeType, activeDate);
		if (!targetRoute) return;
		navigate(targetRoute);
		setDropdownOpen(false);
		setMobileSearchOpen(false);
	};

	const handleSearchInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
		if (!dropdownOpen) return;

		if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && suggestions.length > 0) {
			event.preventDefault();
			const direction = event.key === 'ArrowDown' ? 'down' : 'up';
			setActiveIndex((currentIndex) =>
				getNextNavbarSearchActiveIndex(currentIndex, direction, suggestions.length),
			);
			return;
		}

		if (event.key === 'Enter') {
			if (suggestions[selectedIndex]) {
				event.preventDefault();
				handleSelectSuggestion(suggestions[selectedIndex]);
			} else if (searchQuery.trim()) {
				event.preventDefault();
				submitSearch();
			}
			return;
		}

		if (event.key === 'Escape') {
			event.preventDefault();
			setActiveIndex(-1);
			setDropdownOpen(false);
			if (mobileSearchOpen) {
				setMobileSearchOpen(false);
				window.requestAnimationFrame(() => mobileSearchButtonRef.current?.focus());
			}
		}
	};

	const closeMobileSearch = () => {
		setDropdownOpen(false);
		setActiveIndex(-1);
		setMobileSearchOpen(false);
		window.requestAnimationFrame(() => mobileSearchButtonRef.current?.focus());
	};

	const handleSearch = (e: FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		submitSearch();
	};

	const handleSelectSuggestion = (suggestion: NavbarSearchSuggestion) => {
		navigate(suggestion.route);
		setDropdownOpen(false);
		setMobileSearchOpen(false);
	};

	const renderDropdown = (mode: 'desktop' | 'mobile') => {
		const listId = `${mode}-navbar-search-suggestions`;
		return (
			<NavbarSearchDropdown
				listId={listId}
				query={searchQuery}
				type={activeType}
				date={activeDate}
				groups={groups}
				status={status}
				error={error}
				activeIndex={selectedIndex}
				onTypeChange={(value) => updateFilter('type', value)}
				onDateChange={(value) => updateFilter('date', value)}
				onActiveIndexChange={setActiveIndex}
				onSelect={handleSelectSuggestion}
				onRetry={retry}
				onShowAllResults={submitSearch}
			/>
		);
	};

	const handleClear = (mode: 'desktop' | 'mobile') => {
		setSearchQuery('');
		setActiveIndex(-1);
		setDropdownOpen(true);
		if (mode === 'mobile') {
			mobileInputRef.current?.focus();
		} else {
			desktopInputRef.current?.focus();
		}
	};

	return (
		<header className="sticky top-0 z-60 flex h-16 w-full items-center justify-between bg-(--navbar) px-4 py-2 transition-colors">
			{mobileSearchOpen ? (
				<div className="flex w-full items-center gap-2 md:hidden">
					<Button
						type="button"
						variant="ghost"
						size="icon"
						aria-label="Close search"
						onClick={closeMobileSearch}
						className="h-10 w-10 shrink-0 rounded-[3px] text-foreground hover:bg-(--sidebar-hover)"
					>
						<ArrowLeftIcon size={20} />
					</Button>
					<NavbarSearchBar
						value={searchQuery}
						onChange={handleSearchChange}
						onSubmit={handleSearch}
						onClear={() => handleClear('mobile')}
						inputRef={mobileInputRef}
						inputId="mobile-navbar-search-input"
						listId="mobile-navbar-search-suggestions"
						activeDescendant={selectedIndex >= 0 && suggestions[selectedIndex]
							? `mobile-navbar-search-suggestions-item-${selectedIndex}`
							: undefined}
						dropdownOpen={dropdownOpen}
						dropdown={renderDropdown('mobile')}
						onOpen={() => setDropdownOpen(true)}
						onKeyDown={handleSearchInputKeyDown}
						className="max-w-none flex-1"
					/>
				</div>
			) : null}

			{/* Left: Sidebar Toggle & Brand */}
			<div
				className={
					mobileSearchOpen
						? 'hidden items-center md:flex md:w-1/4'
						: 'flex items-center md:w-1/4'
				}
			>
				<button
					type="button"
					data-icon-draw-trigger="true"
					onClick={handleSidebarToggle}
					className="flex h-10 w-10 items-center justify-center rounded-[3px] text-foreground transition-all duration-200 hover:bg-(--sidebar-hover) focus:outline-none"
					aria-label="Toggle Sidebar"
				>
					<MenuIcon size={20} data-icon-draw="true" />
				</button>

				<Link to="/" className="group flex items-center">
					{/* Logo Section */}
					<div className="relative z-10 flex items-center gap-2 pl-1">
						<LogoLoader
							size="sm"
							inline
							animate={isFetching > 0}
							ariaLabel={
								isFetching > 0 ? 'Loading content' : 'NovaPlay'
							}
							className="transition-transform duration-300 group-hover:-translate-y-0.5"
						/>
						<span className="text-2xl font-bold tracking-tight text-foreground">
							NovaPlay
						</span>
					</div>
				</Link>
			</div>

			{/* Center: Desktop Search Bar */}
			<div className="hidden flex-1 items-center justify-center px-4 md:flex">
				<NavbarSearchBar
					value={searchQuery}
					onChange={handleSearchChange}
					onSubmit={handleSearch}
					onClear={() => handleClear('desktop')}
					inputRef={desktopInputRef}
					inputId="desktop-navbar-search-input"
					listId="desktop-navbar-search-suggestions"
					activeDescendant={selectedIndex >= 0 && suggestions[selectedIndex]
						? `desktop-navbar-search-suggestions-item-${selectedIndex}`
						: undefined}
					dropdownOpen={dropdownOpen}
					dropdown={renderDropdown('desktop')}
					onOpen={() => setDropdownOpen(true)}
					onKeyDown={handleSearchInputKeyDown}
				/>
			</div>

			{/* Right: Actions & User Profile */}
			<div
				className={
					mobileSearchOpen
						? 'hidden items-center justify-end gap-2 sm:gap-3 md:flex md:w-1/4'
						: 'flex items-center justify-end gap-2 sm:gap-3 md:w-1/4'
				}
			>
				{/* Mobile Search Trigger */}
				<SearchButton
					buttonRef={mobileSearchButtonRef}
					expanded={mobileSearchOpen}
					onClick={() => {
						setActiveIndex(-1);
						setMobileSearchOpen(true);
						setDropdownOpen(true);
					}}
				/>

				{isAuthenticated && (
					<div className="hidden items-center gap-2 sm:flex">
						<CreateButton />
					</div>
				)}

				<ThemeToggle />

				<div className="ml-1 border-l border-border pl-3">
					<UserMenu />
				</div>
			</div>
		</header>
	);
}
