import { PrefetchLink } from '@/components/common/PrefetchLink';
import { CaretDownIcon, CaretUpIcon } from '@/components/icons';
import { LoadingTransition } from '@/components/common/LoadingTransition';
import { LogoLoader } from '@/components/common/LogoLoader';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAuthStore } from '@/features/auth/auth.store';
import { useSidebarSubscribedChannels } from '@/features/subscriptions/hooks/useSidebarSubscribedChannels';
import { getAvatarSrc } from '@/lib/media-fallback';

interface SidebarSubscribedChannelsProps {
	enabled: boolean;
}

export function SidebarSubscribedChannels({
	enabled,
}: SidebarSubscribedChannelsProps) {
	const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
	const {
		channels,
		totalCount,
		isLoading,
		isFetchingNextPage,
		isError,
		canShowMore,
		canShowLess,
		showMore,
		showLess,
	} = useSidebarSubscribedChannels(enabled && isAuthenticated);

	if (!enabled || !isAuthenticated) {
		return null;
	}

	return (
		<div className="mt-2 px-2.5">
			<div className="mb-1 flex items-center justify-between px-2.5">
				<span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
					Channels
				</span>
				{totalCount > 0 && (
					<span className="text-[11px] text-muted-foreground">
						{totalCount}
					</span>
				)}
			</div>

			<LoadingTransition
				isLoading={isLoading}
				size="sm"
				placement="section"
				ariaLabel="Loading channels"
			>
				{isError ? (
					<p className="px-2.5 py-1.5 text-xs text-muted-foreground">
						Unable to load channels
					</p>
				) : channels.length === 0 ? (
					<p className="px-2.5 py-1.5 text-xs text-muted-foreground">
						No subscribed channels yet
					</p>
				) : (
					<div className="space-y-0.5">
						{channels.map((channel) => {
							const initials = (channel.fullName || channel.username)
								.slice(0, 2)
								.toUpperCase();

							return (
								<PrefetchLink
									key={channel._id}
									to={`/channel/${channel.username}`}
									className="flex min-h-11 items-center gap-2.5 rounded-[3px] px-2.5 py-2 text-sm text-foreground transition-colors hover:bg-accent/60 lg:min-h-0 lg:py-1.5"
								>
									<Avatar className="h-6 w-6 shrink-0 ring-1 ring-border/50">
										<AvatarImage
											src={getAvatarSrc(channel.avatar)}
											alt={channel.username}
										/>
										<AvatarFallback className="text-[10px] font-semibold">
											{initials}
										</AvatarFallback>
									</Avatar>
									<span className="min-w-0 flex-1 truncate text-xs font-medium">
										{channel.username}
									</span>
								</PrefetchLink>
							);
						})}

						{canShowMore && (
							<button
								type="button"
								data-icon-draw-trigger="true"
								onClick={() => void showMore()}
								disabled={isFetchingNextPage}
								className="flex min-h-11 w-full items-center gap-2.5 rounded-[3px] px-2.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground disabled:opacity-50 lg:min-h-0 lg:py-1.5"
							>
								{isFetchingNextPage ? (
									<LogoLoader size="xs" inline />
								) : (
									<>
										<CaretDownIcon size={14} className="shrink-0" data-icon-draw="true" />
										<span>Show more</span>
									</>
								)}
							</button>
						)}

						{canShowLess && (
							<button
								type="button"
								data-icon-draw-trigger="true"
								onClick={showLess}
								className="flex min-h-11 w-full items-center gap-2.5 rounded-[3px] px-2.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground lg:min-h-0 lg:py-1.5"
							>
								<CaretUpIcon size={14} className="shrink-0" data-icon-draw="true" />
								<span>Show less</span>
							</button>
						)}
					</div>
				)}
			</LoadingTransition>
		</div>
	);
}
