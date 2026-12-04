import { useState } from 'react';
import {
	SignOutIcon,
	UserCircleIcon,
	GearIcon,
	MonitorPlayIcon,
} from '@/components/icons';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { toast } from 'sonner';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
	BottomSheet,
	BottomSheetItem,
	BottomSheetSeparator,
} from '@/components/ui/bottom-sheet';
import { WarningDotBadge } from '@/components/common/WarningDotBadge';
import { Button } from '@/components/ui/button';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuthStore } from '@/features/auth/auth.store';
import { useLogout } from '@/features/auth/mutations';
import { useIsMobile } from '@/hooks/useIsMobile';
import { getAvatarSrc, isProfileMediaComplete } from '@/lib/media-fallback';

export function UserMenu() {
	const navigate = useNavigate();
	const isMobile = useIsMobile();
	const reduceMotion = useReducedMotion();
	const [sheetOpen, setSheetOpen] = useState(false);
	const { user, isAuthenticated } = useAuthStore();
	const logoutMutation = useLogout();

	if (!isAuthenticated || !user) {
		return (
			<Button
				onClick={() => navigate('/login')}
				className="min-h-11 rounded-[3px] bg-foreground px-3.5 text-background transition-colors hover:bg-foreground/90 lg:min-h-8 lg:px-2.5"
			>
				Sign in
			</Button>
		);
	}

	const initials =
		user.fullName
			?.split(' ')
			.map((name) => name[0])
			.join('')
			.slice(0, 2)
			.toUpperCase() ?? 'U';
	const hasIncompleteProfileMedia = !isProfileMediaComplete(user);

	const handleNavigate = (path: string) => {
		setSheetOpen(false);
		navigate(path);
	};

	const handleLogout = () => {
		logoutMutation.mutate(undefined, {
			onSettled: () => {
				setSheetOpen(false);
				toast.success('Signed out');
				navigate('/');
			},
		});
	};

	const avatarTriggerContent = (
		<span className="relative inline-flex">
			<Avatar className="h-9 w-9 cursor-pointer border-2 border-border transition-colors">
				<AvatarImage src={getAvatarSrc(user.avatar)} alt={user.fullName} />
				<AvatarFallback className="bg-muted text-muted-foreground">
					{initials}
				</AvatarFallback>
			</Avatar>
			{hasIncompleteProfileMedia && (
				<WarningDotBadge
					label="Incomplete profile media"
					title="Upload avatar and cover image to complete your profile"
					className="absolute -top-0.5 -right-0.5 z-10 rounded-[3px] ring-2 ring-(--navbar)"
				/>
			)}
		</span>
	);

	const profileHeader = (
		<div className="flex items-center gap-3">
			<Avatar className="h-11 w-11 ring-1 ring-border">
				<AvatarImage src={getAvatarSrc(user.avatar)} alt={user.fullName} />
				<AvatarFallback className="bg-muted/40 font-medium text-foreground">
					{initials}
				</AvatarFallback>
			</Avatar>

			<div className="flex min-w-0 flex-1 flex-col">
				<p className="truncate text-sm font-semibold text-foreground">
					{user.fullName}
				</p>
				<p className="truncate text-xs text-muted-foreground">
					@{user.username}
				</p>
			</div>
		</div>
	);

	if (isMobile) {
		return (
			<>
				<button
					type="button"
					data-avatar-trigger="true"
					aria-label={`Account menu for ${user.fullName}`}
					aria-expanded={sheetOpen}
					aria-haspopup="dialog"
					onClick={() => setSheetOpen((open) => !open)}
					className="relative inline-flex h-11 w-11 items-center justify-center rounded-full outline-none ring-offset-background transition-colors focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
				>
					{avatarTriggerContent}
				</button>

				<BottomSheet
					open={sheetOpen}
					onOpenChange={setSheetOpen}
					title={user.fullName}
					description={`Account menu for @${user.username}`}
					header={profileHeader}
				>
					<div role="menu" aria-label="Account actions" className="space-y-1">
						<BottomSheetItem
							role="menuitem"
							onClick={() => handleNavigate(`/channel/${user.username}`)}
							className="justify-between"
						>
							<span className="flex items-center gap-3">
								<UserCircleIcon
									size={20}
									weight="regular"
									className="text-foreground"
									aria-hidden="true"
								/>
								<span>My Channel</span>
							</span>
							{hasIncompleteProfileMedia && (
								<span className="flex items-center gap-1.5 text-[11px] font-medium text-(--warning)">
									<span>Upload media</span>
									<WarningDotBadge
										label="Upload avatar and cover image in My Channel"
										className="h-2.5 w-2.5"
									/>
								</span>
							)}
						</BottomSheetItem>

						<BottomSheetItem
							role="menuitem"
							onClick={() => handleNavigate('/studio')}
						>
							<MonitorPlayIcon
								size={20}
								weight="regular"
								className="text-info"
								aria-hidden="true"
							/>
							<span>Creator Studio</span>
						</BottomSheetItem>

						<BottomSheetItem
							role="menuitem"
							onClick={() => handleNavigate('/settings')}
						>
							<GearIcon
								size={20}
								weight="regular"
								className="text-muted-foreground"
								aria-hidden="true"
							/>
							<span>Settings</span>
						</BottomSheetItem>

						<BottomSheetSeparator />

						<BottomSheetItem
							role="menuitem"
							variant="destructive"
							disabled={logoutMutation.isPending}
							onClick={handleLogout}
						>
							<SignOutIcon size={20} weight="regular" aria-hidden="true" />
							<span>
								{logoutMutation.isPending ? 'Signing out...' : 'Sign out'}
							</span>
						</BottomSheetItem>
					</div>
				</BottomSheet>
			</>
		);
	}

	return (
		<DropdownMenu>
			<motion.div
				whileTap={reduceMotion ? undefined : { scale: 0.98 }}
				className="inline-block rounded-[3px]"
			>
				<DropdownMenuTrigger className="relative rounded-[3px] outline-none ring-offset-background transition-all focus-visible:ring-2 focus-visible:ring-ring">
					{avatarTriggerContent}
				</DropdownMenuTrigger>
			</motion.div>

			<DropdownMenuContent
				align="end"
				sideOffset={10}
				className="w-72 rounded-[3px] border border-border bg-popover p-0 text-popover-foreground shadow-none"
			>
				<div className="p-4">{profileHeader}</div>

				<DropdownMenuSeparator className="m-0 bg-border/60" />

				<DropdownMenuGroup className="p-1.5">
					<DropdownMenuItem
						onClick={() => navigate(`/channel/${user.username}`)}
						className="flex cursor-pointer items-center justify-between gap-3 rounded-[3px] px-3 py-2.5 transition-colors hover:bg-sidebar-hover focus:bg-sidebar-hover"
					>
						<span className="flex items-center gap-3">
							<UserCircleIcon
								size={20}
								weight="regular"
								className="text-foreground"
							/>
							<span className="font-medium">My Channel</span>
						</span>
						{hasIncompleteProfileMedia && (
							<span className="flex items-center gap-1.5 text-[11px] font-medium text-(--warning)">
								<span>Upload media</span>
								<WarningDotBadge
									label="Upload avatar and cover image in My Channel"
									className="h-2.5 w-2.5"
								/>
							</span>
						)}
					</DropdownMenuItem>

					<DropdownMenuItem
						onClick={() => navigate('/studio')}
						className="flex cursor-pointer items-center gap-3 rounded-[3px] px-3 py-2.5 transition-colors hover:bg-sidebar-hover focus:bg-sidebar-hover"
					>
						<MonitorPlayIcon
							size={20}
							weight="regular"
							className="text-info"
						/>
						<span className="font-medium">Creator Studio</span>
					</DropdownMenuItem>

					<DropdownMenuItem
						onClick={() => navigate('/settings')}
						className="flex cursor-pointer items-center gap-3 rounded-[3px] px-3 py-2.5 transition-colors hover:bg-sidebar-hover focus:bg-sidebar-hover"
					>
						<GearIcon
							size={20}
							weight="regular"
							className="text-muted-foreground"
						/>
						<span className="font-medium">Settings</span>
					</DropdownMenuItem>
				</DropdownMenuGroup>

				<DropdownMenuSeparator className="m-0 bg-border/60" />

				<div className="p-1.5">
					<DropdownMenuItem
						disabled={logoutMutation.isPending}
						onClick={handleLogout}
						className="flex cursor-pointer items-center gap-3 rounded-[3px] px-3 py-2.5 text-destructive transition-colors hover:bg-destructive/10 focus:bg-destructive/10 focus:text-destructive"
					>
						<SignOutIcon size={20} weight="regular" />
						<span className="font-medium">
							{logoutMutation.isPending ? 'Signing out...' : 'Sign out'}
						</span>
					</DropdownMenuItem>
				</div>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
