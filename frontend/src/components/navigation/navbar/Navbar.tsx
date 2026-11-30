import { useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useIsFetching } from '@tanstack/react-query';
import { ArrowLeftIcon, MagnifyingGlassIcon, MenuIcon } from '@/components/icons';
import { LogoLoader } from '@/components/common/LogoLoader';
import { ThemeToggle } from '@/components/theme';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/features/auth/auth.store';
import { useToggleAppSidebar } from '@/hooks/useToggleAppSidebar';
import { ROUTES } from '@/routes/route-paths';
import { CreateButton } from './CreateButton';
import { NavbarSearchBar } from './NavbarSearchBar';
import {
	buildSearchRoute,
	getSyncedSearchInputValue,
} from './navbar-search.utils';
import { UserMenu } from './UserMenu';
import { CommandSearchDialog } from './CommandSearchDialog';

export function Navbar() {
	const navigate = useNavigate();
	const location = useLocation();
	const [searchParams] = useSearchParams();
	const urlQ = searchParams.get('q');

	const [searchQuery, setSearchQuery] = useState(
		() =>
			getSyncedSearchInputValue(location.pathname, urlQ, ROUTES.SEARCH) ??
			'',
	);
	const [prevSyncKey, setPrevSyncKey] = useState(
		`${location.pathname}:${urlQ ?? ''}`,
	);
	const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

	const desktopInputRef = useRef<HTMLInputElement | null>(null);
	const mobileInputRef = useRef<HTMLInputElement | null>(null);

	const syncKey = `${location.pathname}:${urlQ ?? ''}`;
	if (syncKey !== prevSyncKey) {
		setPrevSyncKey(syncKey);
		const synced = getSyncedSearchInputValue(
			location.pathname,
			urlQ,
			ROUTES.SEARCH,
		);
		if (synced !== null) {
			setSearchQuery(synced);
		}
	}

	const handleSidebarToggle = useToggleAppSidebar();
	const { isAuthenticated } = useAuthStore();
	const isFetching = useIsFetching();

	const handleSearch = (e: FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		const targetRoute = buildSearchRoute(searchQuery);
		if (!targetRoute) return;
		navigate(targetRoute);
		setMobileSearchOpen(false);
	};

	const handleClear = (mode: 'desktop' | 'mobile') => {
		setSearchQuery('');
		if (mode === 'mobile') {
			mobileInputRef.current?.focus();
		} else {
			desktopInputRef.current?.focus();
		}
	};

	return (
		<>
		<header className="sticky top-0 z-60 flex h-16 w-full items-center justify-between bg-(--navbar) px-4 py-2 transition-colors">
			{mobileSearchOpen ? (
				<div className="flex w-full items-center gap-2 md:hidden">
					<Button
						type="button"
						variant="ghost"
						size="icon"
						aria-label="Close search"
						onClick={() => setMobileSearchOpen(false)}
						className="h-10 w-10 shrink-0 rounded-[3px] text-foreground hover:bg-(--sidebar-hover)"
					>
						<ArrowLeftIcon size={20} />
					</Button>
					<NavbarSearchBar
						value={searchQuery}
						onChange={setSearchQuery}
						onSubmit={handleSearch}
						onClear={() => handleClear('mobile')}
						inputRef={mobileInputRef}
						autoFocus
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
					onChange={setSearchQuery}
					onSubmit={handleSearch}
					onClear={() => handleClear('desktop')}
					inputRef={desktopInputRef}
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
				<button
					type="button"
					onClick={() => setMobileSearchOpen(true)}
					aria-label="Open search"
					className="flex h-10 w-10 items-center justify-center rounded-[3px] text-foreground transition-colors hover:bg-(--sidebar-hover) md:hidden"
				>
					<MagnifyingGlassIcon size={20} />
				</button>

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
		<CommandSearchDialog />
		</>
	);
}
