import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
	ArrowLeftIcon,
	ClockIcon,
	PencilSimpleIcon,
} from '@/components/icons';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingTransition } from '@/components/common/LoadingTransition';
import { QueryErrorState } from '@/components/common/QueryErrorState';
import { SaveButton } from '@/components/common/SaveButton';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/features/auth/auth.store';
import { PlaylistDetailSkeleton } from '@/features/playlist/components/PlaylistDetailSkeleton';
import { PlaylistVideoList } from '@/features/playlist/components/PlaylistVideoList';
import { useWatchLater } from '@/features/playlist/hooks/useWatchLater';
import { useRemoveVideoFromPlaylist } from '@/features/playlist/hooks/useRemoveVideoFromPlaylist';
import { useReorderPlaylistVideos } from '@/features/playlist/hooks/useReorderPlaylistVideos';
import type { PlaylistVideoStub } from '@/features/playlist/types/playlist.schemas';
import { getPlaylistSaveChanges } from '@/features/playlist/utils/playlist-reorder.utils';
import { useSavedConfirmation } from '@/hooks/useSavedConfirmation';
import { ROUTES } from '@/routes/route-paths';

export default function WatchLaterPage() {
	const currentUser = useAuthStore((state) => state.user);
	const {
		data: playlist,
		isLoading,
		isError,
		isFetching,
		refetch,
	} = useWatchLater();
	const removeVideoMutation = useRemoveVideoFromPlaylist();
	const reorderVideosMutation = useReorderPlaylistVideos();
	const saveFeedback = useSavedConfirmation();

	const [isEditing, setIsEditing] = useState(false);
	const [draftVideos, setDraftVideos] = useState<PlaylistVideoStub[]>([]);

	const isOwner = Boolean(
		currentUser?._id &&
			playlist?.owner?._id &&
			currentUser._id === playlist.owner._id,
	);
	const isSaving = reorderVideosMutation.isPending;
	const isSaveLocked = isSaving || saveFeedback.isSaved;

	const handleStartEdit = () => {
		if (!playlist) return;
		saveFeedback.resetSaved();
		setDraftVideos(playlist.videos);
		setIsEditing(true);
	};

	const handleCancelEdit = () => {
		saveFeedback.resetSaved();
		setIsEditing(false);
	};

	const handleSaveEdit = async () => {
		if (!playlist || isSaveLocked) return;

		const { orderChanged } = getPlaylistSaveChanges({
			initialName: playlist.name,
			initialDescription: playlist.description,
			draftName: playlist.name,
			draftDescription: playlist.description,
			initialVideos: playlist.videos,
			draftVideos,
			isSystem: true,
		});

		if (!orderChanged) {
			setIsEditing(false);
			return;
		}

		try {
			await reorderVideosMutation.mutateAsync({
				playlistId: playlist._id,
				videos: draftVideos,
			});
			toast.success('Watch Later order updated');
			saveFeedback.triggerSaved(() => setIsEditing(false));
		} catch {
			// Errors are handled by mutation onError callbacks; keep edit mode open.
		}
	};

	const handleRemoveVideo = (videoId: string) => {
		if (!playlist) return;
		const previousDraft = draftVideos;
		if (isEditing) {
			setDraftVideos((prev) => prev.filter((video) => video._id !== videoId));
		}

		removeVideoMutation.mutate(
			{
				videoId,
				playlistId: playlist._id,
			},
			{
				onError: () => {
					if (isEditing) {
						setDraftVideos(previousDraft);
					}
				},
				onUndo: () => {
					if (isEditing) {
						setDraftVideos(previousDraft);
					}
				},
			},
		);
	};

	const displayedVideos = isEditing
		? draftVideos
		: (playlist?.videos ?? []);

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
					ariaLabel="Loading Watch Later"
					loader={<PlaylistDetailSkeleton ariaLabel="Loading Watch Later" />}
				>
					{isError || !playlist ? (
						<QueryErrorState
							icon={<ClockIcon size={24} aria-hidden="true" />}
							title="Unable to load Watch Later"
							description="Please check your connection and try again."
							isRetrying={isFetching}
							onRetry={() => void refetch()}
						/>
					) : (
						<div className="space-y-6">
							<header className="flex flex-col gap-4 rounded-[3px] border border-[var(--border)] bg-[var(--card)] p-5 sm:flex-row sm:items-start sm:justify-between">
								<div className="space-y-1">
									<div className="flex items-center gap-2.5">
										<ClockIcon size={24} className="text-foreground" />
										<h1 className="text-[21px] font-semibold tracking-[-0.02em] leading-snug text-[var(--foreground)]">
											{playlist.name}
										</h1>
									</div>
									<p className="text-sm text-[var(--muted-foreground)]">
										{playlist.description || 'Saved videos to watch later'}
									</p>
									<p className="pt-1 text-xs text-[var(--muted-foreground)]">
										{displayedVideos.length}{' '}
										{displayedVideos.length === 1 ? 'video' : 'videos'}
									</p>
								</div>

								{isOwner && displayedVideos.length > 0 ? (
									<div className="flex shrink-0 items-center gap-2">
										{isEditing ? (
											<>
												<Button
													type="button"
													variant="ghost"
													size="sm"
													onClick={handleCancelEdit}
													disabled={isSaveLocked}
													className="rounded-[3px]"
												>
													Cancel
												</Button>
												<SaveButton
													type="button"
													size="sm"
													onClick={handleSaveEdit}
													isPending={isSaving}
													isSaved={saveFeedback.isSaved}
													disabled={saveFeedback.isSaved}
													className="rounded-[3px]"
												/>
											</>
										) : (
											<Button
												type="button"
												variant="outline"
												size="sm"
												onClick={handleStartEdit}
												className="gap-1.5 rounded-[3px]"
											>
												<PencilSimpleIcon size={14} />
												<span>Edit</span>
											</Button>
										)}
									</div>
								) : null}
							</header>

							{displayedVideos.length === 0 ? (
								<EmptyState
									icon={<ClockIcon size={40} />}
									title="No videos in Watch Later"
									description="Save videos from any video card menu to watch them later."
								/>
							) : (
								<PlaylistVideoList
									videos={displayedVideos}
									isOwner={isOwner}
									isEditing={isEditing}
									isRemoving={removeVideoMutation.isPending}
									onStartEdit={
										isOwner && !isEditing ? handleStartEdit : undefined
									}
									onDraftReorder={setDraftVideos}
									onRemove={
										isOwner && isEditing ? handleRemoveVideo : undefined
									}
								/>
							)}
						</div>
					)}
				</LoadingTransition>
			</div>
		</ErrorBoundary>
	);
}
