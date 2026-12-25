import {
	SignOutIcon,
	UserCircleIcon,
	GearIcon,
	MonitorPlayIcon,
} from '@/components/icons';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { WarningDotBadge } from '@/components/common/WarningDotBadge';
import { Button } from '@/components/ui/button';
import {
	MenuModal,
	MenuModalContent,
	MenuModalGroup,
	MenuModalHeader,
	MenuModalItem,
	MenuModalSeparator,
	MenuModalTrigger,
} from '@/components/ui/menu-modal';
import { useAuthStore } from '@/features/auth/auth.store';
import { useLogout } from '@/features/auth/mutations';
import { getAvatarSrc, isProfileMediaComplete } from '@/lib/media-fallback';

export function UserMenu() {
	const navigate = useNavigate();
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

	const handleLogout = () => {
		logoutMutation.mutate(undefined, {
			onSettled: () => {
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

	return (
		<MenuModal>
			<MenuModalTrigger
				data-avatar-trigger="true"
				aria-label={`Account menu for ${user.fullName}`}
				className="relative inline-flex h-11 w-11 items-center justify-center rounded-full outline-none ring-offset-background transition-colors focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none lg:h-9 lg:w-9"
			>
				{avatarTriggerContent}
			</MenuModalTrigger>

			<MenuModalContent
				align="end"
				sideOffset={8}
				aria-label={`Account menu for ${user.fullName}`}
				className="w-72 p-0"
			>
				<MenuModalHeader className="p-4">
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
				</MenuModalHeader>

				<MenuModalSeparator className="m-0 bg-border/60" />

				<MenuModalGroup className="p-1.5">
					<MenuModalItem
						onClick={() => navigate(`/channel/${user.username}`)}
						className="justify-between gap-3 py-2.5 lg:py-2"
					>
						<span className="flex items-center gap-3">
							<UserCircleIcon
								size={20}
								weight="regular"
								className="size-5 text-foreground"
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
					</MenuModalItem>

					<MenuModalItem
						onClick={() => navigate('/studio')}
						className="gap-3 py-2.5 lg:py-2"
					>
						<MonitorPlayIcon
							size={20}
							weight="regular"
							className="size-5 text-info"
							aria-hidden="true"
						/>
						<span>Creator Studio</span>
					</MenuModalItem>

					<MenuModalItem
						onClick={() => navigate('/settings')}
						className="gap-3 py-2.5 lg:py-2"
					>
						<GearIcon
							size={20}
							weight="regular"
							className="size-5 text-muted-foreground"
							aria-hidden="true"
						/>
						<span>Settings</span>
					</MenuModalItem>
				</MenuModalGroup>

				<MenuModalSeparator className="m-0 bg-border/60" />

				<div className="p-1.5">
					<MenuModalItem
						variant="destructive"
						disabled={logoutMutation.isPending}
						onClick={handleLogout}
						className="gap-3 py-2.5 lg:py-2"
					>
						<SignOutIcon size={20} weight="regular" className="size-5" aria-hidden="true" />
						<span>
							{logoutMutation.isPending ? 'Signing out...' : 'Sign out'}
						</span>
					</MenuModalItem>
				</div>
			</MenuModalContent>
		</MenuModal>
	);
}
