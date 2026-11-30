import { Link } from 'react-router-dom';
import {
	ArrowSquareOutIcon,
	DesktopIcon,
	MoonIcon,
	MoonStarsIcon,
	PaletteIcon,
	PlayCircleIcon,
	SignInIcon,
	SunDimIcon,
	UserCircleIcon,
} from '@/components/icons';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/features/auth/auth.store';
import { useUpdatePlaybackPreferences } from '@/features/settings/hooks/useUpdatePlaybackPreferences';
import { useTheme } from '@/hooks/use-theme';
import { getAvatarSrc } from '@/lib/media-fallback';
import { cn } from '@/lib/utils';
import { ROUTES } from '@/routes/route-paths';
import type { Theme } from '@/types/theme.types';

const THEME_OPTIONS: ReadonlyArray<{
	value: Theme;
	label: string;
	icon: typeof SunDimIcon;
}> = [
	{ value: 'light', label: 'Light', icon: SunDimIcon },
	{ value: 'dark', label: 'Dark', icon: MoonIcon },
	{ value: 'night', label: 'Night', icon: MoonStarsIcon },
	{ value: 'system', label: 'System', icon: DesktopIcon },
];

export default function SettingsPage() {
	const { user, isAuthenticated } = useAuthStore();
	const { theme, setTheme } = useTheme();
	const { autoplay, isPending: isAutoplayPending, toggleAutoplayPreference } =
		useUpdatePlaybackPreferences();

	return (
		<ErrorBoundary>
			<div className="mx-auto max-w-2xl space-y-3 px-6 py-6 xl:px-8">
				<h1 className="page-title text-foreground">Settings</h1>

				{/* Theme */}
				<section className="flex flex-wrap items-center justify-between gap-3 rounded-[3px] border border-border bg-[var(--card)] px-4 py-3.5">
					<div className="flex items-center gap-2.5">
						<PaletteIcon size={20} weight="duotone" className="text-foreground" />
						<h2 className="text-sm font-semibold text-foreground">Theme</h2>
					</div>

					<div
						role="radiogroup"
						aria-label="Theme selection"
						className="flex flex-wrap items-center gap-1.5"
					>
						{THEME_OPTIONS.map((option) => {
							const Icon = option.icon;
							const isSelected = theme === option.value;

							return (
								<Button
									key={option.value}
									type="button"
									role="radio"
									aria-checked={isSelected}
									aria-label={option.label}
									title={option.label}
									variant={isSelected ? 'default' : 'outline'}
									size="sm"
									onClick={() => setTheme(option.value)}
									className="gap-1.5 rounded-[3px] px-3"
								>
									<Icon
										size={16}
										weight={isSelected ? 'fill' : 'regular'}
									/>
									<span className="text-xs">{option.label}</span>
								</Button>
							);
						})}
					</div>
				</section>

				{/* Autoplay */}
				<section className="flex items-center justify-between gap-4 rounded-[3px] border border-border bg-[var(--card)] px-4 py-3.5">
					<div className="flex items-center gap-2.5">
						<PlayCircleIcon
							size={20}
							weight="duotone"
							className="text-foreground"
						/>
						<h2 className="text-sm font-semibold text-foreground">Autoplay</h2>
					</div>

					<button
						id="settings-autoplay-toggle"
						type="button"
						role="switch"
						aria-checked={autoplay}
						aria-label="Toggle video autoplay"
						disabled={isAutoplayPending}
						onClick={toggleAutoplayPreference}
						className={cn(
							'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-[3px] border border-transparent transition-colors',
							'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
							autoplay ? 'bg-foreground' : 'bg-muted',
						)}
					>
						<span
							className={cn(
								'pointer-events-none inline-block h-5 w-5 rounded-[3px] bg-background shadow-none transition-transform',
								autoplay ? 'translate-x-5' : 'translate-x-0.5',
							)}
						/>
					</button>
				</section>

				{/* Account / Channel */}
				{isAuthenticated && user ? (
					<>
						<section className="flex items-center justify-between gap-3 rounded-[3px] border border-border bg-[var(--card)] px-4 py-3.5">
							<div className="flex min-w-0 items-center gap-2.5">
								<Avatar className="h-8 w-8 ring-1 ring-border">
									<AvatarImage
										src={getAvatarSrc(user.avatar)}
										alt={user.fullName}
									/>
									<AvatarFallback>
										{user.fullName.slice(0, 2).toUpperCase()}
									</AvatarFallback>
								</Avatar>
								<div className="min-w-0">
									<h2 className="truncate text-sm font-semibold text-foreground">
										Manage Account
									</h2>
									<p className="truncate text-xs text-muted-foreground">
										Edit your profile details and password.
									</p>
								</div>
							</div>

							<Link to={ROUTES.MANAGE_ACCOUNT}>
								<Button
									type="button"
									size="sm"
									variant="outline"
									aria-label="Manage Account"
									className="gap-1.5 rounded-[3px] px-3"
								>
									<span className="text-xs">Manage Account</span>
									<ArrowSquareOutIcon size={15} />
								</Button>
							</Link>
						</section>
					</>
				) : (
					<section className="flex items-center justify-between gap-3 rounded-[3px] border border-border bg-[var(--card)] px-4 py-3.5">
						<div className="flex items-center gap-2.5">
							<UserCircleIcon
								size={20}
								weight="duotone"
								className="text-foreground"
							/>
							<h2 className="text-sm font-semibold text-foreground">
								Account
							</h2>
						</div>

						<Link to={ROUTES.LOGIN}>
							<Button
								type="button"
								size="sm"
								className="gap-1.5 rounded-[3px] px-4"
							>
								<SignInIcon size={15} />
								<span className="text-xs">Sign in</span>
							</Button>
						</Link>
					</section>
				)}
			</div>
		</ErrorBoundary>
	);
}
