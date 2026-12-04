import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useIsFetching } from '@tanstack/react-query';
import { ArrowLeftIcon } from '@/components/icons';
import { LogoLoader } from '@/components/common/LogoLoader';
import { ThemeToggle } from '@/components/theme';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/features/auth/auth.store';
import { useIsMobile } from '@/hooks/useIsMobile';
import { useToggleAppSidebar } from '@/hooks/useToggleAppSidebar';
import { useSidebarMobileOpen } from '@/store/sidebar.selector';
import { ROUTES } from '@/routes/route-paths';
import { CreateButton } from './CreateButton';
import { NavbarSearchBar } from './NavbarSearchBar';
import { NavbarSearchDropdown } from './NavbarSearchDropdown';
import { SearchButton } from './SearchButton';
import {
	getNextNavbarSearchActiveIndex,
	getSyncedSearchInputValue,
	isTargetInsideNavbarSearch,
} from './navbar-search.utils';
import { useNavbarSearch } from '@/features/search/hooks/useNavbarSearch';
import {
	buildNavbarSearchRoute,
	type NavbarSearchSuggestion,
} from '@/features/search/utils/navbar-search.utils';
import { UserMenu } from './UserMenu';

export function Navbar() {
	const navigate = useNavigate();
	const location = useLocation();
	const [searchParams] = useSearchParams();
	const urlQ = searchParams.get('q');
	const urlTag = searchParams.get('tag');

	const [searchQuery, setSearchQuery] = useState(
		() =>
			getSyncedSearchInputValue(location.pathname, urlQ, ROUTES.SEARCH, urlTag) ??
			'',
	);
	const [prevSyncKey, setPrevSyncKey] = useState(
		`${location.pathname}:${urlQ ?? ''}:${urlTag ?? ''}`,
	);
	const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
	const [dropdownOpen, setDropdownOpen] = useState(false);
	const [activeIndex, setActiveIndex] = useState(-1);

	const desktopSearchRef = useRef<HTMLDivElement | null>(null);
	const mobileSearchRef = useRef<HTMLDivElement | null>(null);
	const desktopInputRef = useRef<HTMLInputElement | null>(null);
	const mobileInputRef = useRef<HTMLInputElement | null>(null);
	const mobileSearchButtonRef = useRef<HTMLButtonElement | null>(null);

	useEffect(() => {
		if (!mobileSearchOpen) return;
		const frameId = window.requestAnimationFrame(() => mobileInputRef.current?.focus());
		return () => window.cancelAnimationFrame(frameId);
	}, [mobileSearchOpen]);

	useEffect(() => {
		if (!dropdownOpen && !mobileSearchOpen) return;

		const handleOutsideInteraction = (event: Event) => {
			if (
				isTargetInsideNavbarSearch(event.target, [
					desktopSearchRef.current,
					mobileSearchRef.current,
				])
			) {
				return;
			}
			setDropdownOpen(false);
			setActiveIndex(-1);
			setMobileSearchOpen(false);
		};

		document.addEventListener('pointerdown', handleOutsideInteraction);
		document.addEventListener('focusin', handleOutsideInteraction);
		return () => {
			document.removeEventListener('pointerdown', handleOutsideInteraction);
			document.removeEventListener('focusin', handleOutsideInteraction);
		};
	}, [dropdownOpen, mobileSearchOpen]);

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

	const syncKey = `${location.pathname}:${urlQ ?? ''}:${urlTag ?? ''}`;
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
	}

	const { groups, status, error, retry } = useNavbarSearch({
		query: searchQuery,
		enabled: dropdownOpen,
	});
	const suggestions = groups.flatMap((group) => group.items);
	const selectedIndex = activeIndex >= 0 && suggestions.length > 0
		? Math.min(activeIndex, suggestions.length - 1)
		: -1;

	const handleSidebarToggle = useToggleAppSidebar();
	const isMobile = useIsMobile();
	const mobileSidebarOpen = useSidebarMobileOpen();
	const { isAuthenticated } = useAuthStore();
	const isFetching = useIsFetching();

	const handleSearchChange = (value: string) => {
		setSearchQuery(value);
		setActiveIndex(-1);
		setDropdownOpen(true);
	};

	const submitSearch = () => {
		const targetRoute = buildNavbarSearchRoute(searchQuery);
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
				groups={groups}
				status={status}
				error={error}
				activeIndex={selectedIndex}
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
		<header className="sticky top-0 z-60 flex min-h-[calc(4rem+env(safe-area-inset-top))] w-full items-center justify-between bg-(--navbar) pt-[calc(0.5rem+env(safe-area-inset-top))] pb-2 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] transition-colors motion-reduce:transition-none sm:pl-[max(1rem,env(safe-area-inset-left))] sm:pr-[max(1rem,env(safe-area-inset-right))]">
			{mobileSearchOpen ? (
				<div ref={mobileSearchRef} className="flex w-full items-center gap-2 md:hidden">
					<Button
						type="button"
						variant="ghost"
						size="icon"
						aria-label="Close search"
						onClick={closeMobileSearch}
						className="h-11 w-11 shrink-0 rounded-[3px] text-foreground hover:bg-(--sidebar-hover)"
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
					aria-expanded={isMobile ? mobileSidebarOpen : undefined}
					aria-controls={isMobile ? 'mobile-navigation-drawer' : undefined}
					className="nav-menu-toggle relative flex h-11 w-11 items-center justify-center rounded-[3px] text-foreground transition-colors duration-200 hover:bg-(--sidebar-hover) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none lg:h-10 lg:w-10"
					aria-label={isMobile ? 'Open navigation menu' : 'Toggle Sidebar'}
				>
					<span aria-hidden="true" />
					<span aria-hidden="true" />
					<span aria-hidden="true" />
				</button>

				<Link to="/" className="group flex min-h-11 items-center lg:min-h-0">
					{/* Logo Section */}
					<div className="relative z-10 flex items-center gap-1.5 pl-1 sm:gap-2">
						<LogoLoader
							size="sm"
							inline
							animate={isFetching > 0}
							ariaLabel={
								isFetching > 0 ? 'Loading content' : 'NovaPlay'
							}
							className="transition-transform duration-300 group-hover:-translate-y-0.5 motion-reduce:transition-none"
						/>
						<span className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
							NovaPlay
						</span>
					</div>
				</Link>
			</div>

			{/* Center: Desktop Search Bar */}
			<div className="hidden flex-1 items-center justify-center px-4 md:flex">
				<NavbarSearchBar
					containerRef={desktopSearchRef}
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
						? 'hidden items-center justify-end gap-1 sm:gap-2 md:flex md:w-1/4'
						: 'flex items-center justify-end gap-1 sm:gap-2 md:w-1/4'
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
					<div className="hidden items-center gap-2 lg:flex">
						<CreateButton />
					</div>
				)}

				{!isMobile && <ThemeToggle />}

				<div className="ml-0.5 border-l border-border pl-1.5 sm:ml-1 sm:pl-3">
					<UserMenu />
				</div>
			</div>
		</header>
	);
}
