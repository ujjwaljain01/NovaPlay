import { Link, useParams } from 'react-router-dom';
import { ArrowLeftIcon, PlaylistIcon } from '@/components/icons';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingTransition } from '@/components/common/LoadingTransition';
import { Button } from '@/components/ui/button';
import { PlaylistVideoRow } from '@/features/playlist/components/PlaylistVideoRow';
import { usePlaylistDetail } from '@/features/playlist/hooks/usePlaylistDetail';
import { useRemoveVideoFromPlaylist } from '@/features/playlist/hooks/useRemoveVideoFromPlaylist';
import { ROUTES } from '@/routes/route-paths';

export default function PlaylistDetailPage() {
	const { playlistId = '' } = useParams<{ playlistId: string }>();
	const { data: playlist, isLoading, isError } = usePlaylistDetail(playlistId);
	const removeVideoMutation = useRemoveVideoFromPlaylist();

	return (
		<ErrorBoundary>
			<div className="mx-auto max-w-[1440px] space-y-6 px-6 py-6 xl:px-8">
				<Link to={ROUTES.PLAYLISTS}>
					<Button variant="ghost" size="sm" className="gap-1.5 rounded-[3px]">
						<ArrowLeftIcon size={14} />
						<span>Back to playlists</span>
					</Button>
				</Link>

				<LoadingTransition
					isLoading={isLoading}
					size="lg"
					placement="page"
					ariaLabel="Loading playlist"
				>
					{isError || !playlist ? (
						<EmptyState
							icon={<PlaylistIcon size={40} />}
							title="Playlist not found"
							description="This playlist may have been deleted or could not be loaded."
						/>
					) : (
						<div className="space-y-6">
							<header className="space-y-1 rounded-[3px] border border-[var(--border)] bg-[var(--card)] p-5">
								<h1 className="text-[21px] font-semibold tracking-[-0.02em] leading-snug text-[var(--foreground)]">
									{playlist.name}
								</h1>
								<p className="text-sm text-[var(--muted-foreground)]">
									{playlist.description}
								</p>
								<p className="pt-1 text-xs text-[var(--muted-foreground)]">
									{playlist.videos.length}{' '}
									{playlist.videos.length === 1 ? 'video' : 'videos'}
								</p>
							</header>

							{playlist.videos.length === 0 ? (
								<EmptyState
									icon={<PlaylistIcon size={40} />}
									title="No videos in this playlist"
									description="Add videos to this playlist to watch them here."
								/>
							) : (
								<div className="space-y-3">
									{playlist.videos.map((video) => (
										<PlaylistVideoRow
											key={video._id}
											_id={video._id}
											title={video.title}
											thumbnail={video.thumbnail}
											duration={video.duration}
											ownerName={video.owner?.fullName}
											isRemoving={removeVideoMutation.isPending}
											onRemove={(videoId) =>
												removeVideoMutation.mutate({
													videoId,
													playlistId: playlist._id,
												})
											}
										/>
									))}
								</div>
							)}
						</div>
					)}
				</LoadingTransition>
			</div>
		</ErrorBoundary>
	);
}
