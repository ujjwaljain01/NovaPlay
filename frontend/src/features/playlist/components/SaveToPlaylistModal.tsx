import { Link } from 'react-router-dom';
import {
	BookmarkSimpleIcon,
	CheckIcon,
	ClockIcon,
	PlaylistIcon,
} from '@/components/icons';
import { LoadingTransition } from '@/components/common/LoadingTransition';
import { Button } from '@/components/ui/button';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { ROUTES } from '@/routes/route-paths';
import { usePlaylists } from '../hooks/usePlaylists';
import { useToggleVideoInPlaylist } from '../hooks/useToggleVideoInPlaylist';
import { PlaylistVisibilityBadge } from './PlaylistVisibilityBadge';

export interface SaveToPlaylistModalProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	videoId: string;
	userId: string;
}

export function SaveToPlaylistModal({
	open,
	onOpenChange,
	videoId,
	userId,
}: SaveToPlaylistModalProps) {
	const {
		data: playlists = [],
		isLoading,
		isError,
		refetch,
	} = usePlaylists(open ? userId : '');
	const toggleMutation = useToggleVideoInPlaylist(userId);

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="border border-border bg-[var(--card)] text-[var(--card-foreground)] sm:max-w-sm">
				<DialogHeader>
					<div className="flex items-center gap-2.5">
						<div className="flex h-8 w-8 items-center justify-center rounded-[3px] bg-[var(--muted)] text-foreground">
							<BookmarkSimpleIcon size={18} weight="regular" />
						</div>
						<div>
							<DialogTitle>Save video to...</DialogTitle>
							<DialogDescription>
								Select one or more playlists for this video.
							</DialogDescription>
						</div>
					</div>
				</DialogHeader>

				<LoadingTransition
					isLoading={isLoading}
					size="sm"
					placement="section"
					ariaLabel="Loading playlists"
				>
					{isError ? (
						<div className="space-y-3 rounded-[3px] border border-border bg-[var(--muted)] p-4 text-center">
							<p className="text-sm text-muted-foreground">
								Unable to load your playlists.
							</p>
							<Button
								type="button"
								size="sm"
								variant="outline"
								onClick={() => void refetch()}
							>
								Retry
							</Button>
						</div>
					) : playlists.length === 0 ? (
						<div className="space-y-3 rounded-[3px] border border-border bg-[var(--muted)] p-4 text-center">
							<p className="text-sm text-muted-foreground">
								You don&apos;t have any playlists yet.
							</p>
							<Link to={ROUTES.PLAYLISTS} onClick={() => onOpenChange(false)}>
								<Button type="button" size="sm" className="rounded-[3px]">
									Create playlist
								</Button>
							</Link>
						</div>
					) : (
						<ScrollArea className="max-h-72 pr-3">
							<div className="space-y-1.5 py-0.5">
								{playlists.map((playlist) => {
									const isSaved = (playlist.videos ?? []).includes(videoId);
									const isWatchLater =
										playlist.systemType === 'watch_later';
									const checkboxId = `save-playlist-${playlist._id}`;

									return (
										<label
											key={playlist._id}
											htmlFor={checkboxId}
											className={cn(
												'flex cursor-pointer items-center justify-between gap-3 rounded-[3px] border px-3 py-2.5 transition-colors',
												isSaved
													? 'border-border bg-[var(--accent)]'
													: 'border-border bg-[var(--background)] hover:bg-[var(--muted)]',
											)}
										>
											<div className="flex min-w-0 items-center gap-3">
												<input
													id={checkboxId}
													type="checkbox"
													checked={isSaved}
													disabled={toggleMutation.isPending}
													onChange={() => {
														toggleMutation.mutate({
															videoId,
															playlistId: playlist._id,
															playlistName: playlist.name,
															isCurrentlySaved: isSaved,
														});
													}}
													className="sr-only"
												/>
												<span
													data-checkbox-indicator
													aria-hidden="true"
													className={cn(
														'flex h-5 w-5 shrink-0 items-center justify-center rounded-[3px] border transition-colors',
														isSaved
											? 'border-border bg-foreground text-background'
															: 'border-input bg-[var(--card)]',
													)}
												>
													<CheckIcon
														data-checkbox-check
														size={14}
														weight="fill"
													/>
												</span>
												<div className="min-w-0">
													<p className="truncate text-sm font-medium text-foreground">
														{playlist.name}
													</p>
													<p className="text-xs text-muted-foreground">
														{playlist.totalVideos}{' '}
														{playlist.totalVideos === 1
															? 'video'
															: 'videos'}
													</p>
												</div>
											</div>

											<div className="flex shrink-0 items-center gap-2">
												<PlaylistVisibilityBadge
													visibility={playlist.visibility}
													compact
												/>
												{isWatchLater ? (
													<ClockIcon
														size={16}
														className="shrink-0 text-muted-foreground"
													/>
												) : (
													<PlaylistIcon
														size={16}
														className="shrink-0 text-muted-foreground"
													/>
												)}
											</div>
										</label>
									);
								})}
							</div>
						</ScrollArea>
					)}
				</LoadingTransition>

				<DialogFooter>
					<Link
						to={ROUTES.PLAYLISTS}
						onClick={() => onOpenChange(false)}
						className="mr-auto"
					>
						<Button type="button" variant="ghost" size="sm">
							Manage playlists
						</Button>
					</Link>
					<Button
						type="button"
						variant="outline"
						onClick={() => onOpenChange(false)}
					>
						Done
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
