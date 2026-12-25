import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
	ArrowLeftIcon,
	PencilSimpleIcon,
	PlaylistIcon,
} from '@/components/icons';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingTransition } from '@/components/common/LoadingTransition';
import { QueryErrorState } from '@/components/common/QueryErrorState';
import { SaveButton } from '@/components/common/SaveButton';
import { FormMessage } from '@/components/form/FormMessage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useAuthStore } from '@/features/auth/auth.store';
import { PlaylistDetailSkeleton } from '@/features/playlist/components/PlaylistDetailSkeleton';
import { PlaylistVideoList } from '@/features/playlist/components/PlaylistVideoList';
import { PlaylistVisibilityBadge } from '@/features/playlist/components/PlaylistVisibilityBadge';
import { PlaylistVisibilitySelector } from '@/features/playlist/components/PlaylistVisibilitySelector';
import { usePlaylistDetail } from '@/features/playlist/hooks/usePlaylistDetail';
import { useRemoveVideoFromPlaylist } from '@/features/playlist/hooks/useRemoveVideoFromPlaylist';
import { useReorderPlaylistVideos } from '@/features/playlist/hooks/useReorderPlaylistVideos';
import { useUpdatePlaylist } from '@/features/playlist/hooks/useUpdatePlaylist';
import type {
	PlaylistVideoStub,
	PlaylistVisibility,
} from '@/features/playlist/types/playlist.schemas';
import { getPlaylistSaveChanges } from '@/features/playlist/utils/playlist-reorder.utils';
import { playlistFormSchema } from '@/features/playlist/validation/playlist.schema';
import { useSavedConfirmation } from '@/hooks/useSavedConfirmation';
import { ROUTES } from '@/routes/route-paths';

export default function PlaylistDetailPage() {
	const { playlistId = '' } = useParams<{ playlistId: string }>();
	const currentUser = useAuthStore((state) => state.user);
	const {
		data: playlist,
		isLoading,
		isError,
		isFetching,
		refetch,
	} = usePlaylistDetail(playlistId);
	const removeVideoMutation = useRemoveVideoFromPlaylist();
	const reorderVideosMutation = useReorderPlaylistVideos();
	const updatePlaylistMutation = useUpdatePlaylist();
	const saveFeedback = useSavedConfirmation();

	const [isEditing, setIsEditing] = useState(false);
	const [draftName, setDraftName] = useState('');
	const [draftDescription, setDraftDescription] = useState('');
	const [draftVisibility, setDraftVisibility] =
		useState<PlaylistVisibility>('private');
	const [draftVideos, setDraftVideos] = useState<PlaylistVideoStub[]>([]);
	const [metadataErrors, setMetadataErrors] = useState<{
		name?: string;
		description?: string;
	}>({});

	const isOwner = Boolean(
		currentUser?._id &&
			playlist?.owner?._id &&
			currentUser._id === playlist.owner._id,
	);
	const isSaving =
		updatePlaylistMutation.isPending || reorderVideosMutation.isPending;
	const isSaveLocked = isSaving || saveFeedback.isSaved;

	const handleStartEdit = () => {
		if (!playlist) return;
		saveFeedback.resetSaved();
		setDraftName(playlist.name);
		setDraftDescription(playlist.description);
		setDraftVisibility(playlist.visibility ?? 'private');
		setDraftVideos(playlist.videos);
		setMetadataErrors({});
		setIsEditing(true);
	};

	const handleCancelEdit = () => {
		saveFeedback.resetSaved();
		setIsEditing(false);
		setMetadataErrors({});
	};

	const handleSaveEdit = async () => {
		if (!playlist || isSaveLocked) return;

		const {
			metadataChanged,
			orderChanged,
			normalizedName,
			normalizedDescription,
		} = getPlaylistSaveChanges({
			initialName: playlist.name,
			initialDescription: playlist.description,
			initialVisibility: playlist.visibility ?? 'private',
			draftName,
			draftDescription,
			draftVisibility,
			initialVideos: playlist.videos,
			draftVideos,
			isSystem: Boolean(playlist.isSystem),
		});

		if (metadataChanged) {
			const parsed = playlistFormSchema.safeParse({
				name: draftName,
				description: draftDescription,
			});
			if (!parsed.success) {
				const fieldErrors = parsed.error.flatten().fieldErrors;
				setMetadataErrors({
					name: fieldErrors.name?.[0],
					description: fieldErrors.description?.[0],
				});
				return;
			}
		}

		setMetadataErrors({});

		if (!metadataChanged && !orderChanged) {
			setIsEditing(false);
			return;
		}

		try {
			const requests: Promise<unknown>[] = [];
			if (metadataChanged) {
				requests.push(
					updatePlaylistMutation.mutateAsync({
						playlistId: playlist._id,
						payload: {
							name: normalizedName,
							description: normalizedDescription,
							visibility: draftVisibility,
						},
					}),
				);
			}
			if (orderChanged) {
				requests.push(
					reorderVideosMutation.mutateAsync({
						playlistId: playlist._id,
						videos: draftVideos,
					}),
				);
			}

			await Promise.all(requests);
			if (orderChanged && !metadataChanged) {
				toast.success('Playlist order updated');
			}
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
	const canEditMetadata = isEditing && !playlist?.isSystem;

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
					loader={<PlaylistDetailSkeleton ariaLabel="Loading playlist" />}
				>
					{isError ? (
						<QueryErrorState
							icon={<PlaylistIcon size={24} aria-hidden="true" />}
							title="Unable to load playlist"
							description="Please check your connection and try again."
							isRetrying={isFetching}
							onRetry={() => void refetch()}
						/>
					) : !playlist ? (
						<EmptyState
							icon={<PlaylistIcon size={40} />}
							title="Playlist not found"
							description="This playlist may have been deleted or could not be loaded."
						/>
					) : (
						<div className="space-y-6">
							<header className="flex flex-col gap-4 rounded-[3px] border border-[var(--border)] bg-[var(--card)] p-5 sm:flex-row sm:items-start sm:justify-between">
								<div className="min-w-0 flex-1 space-y-2">
									{canEditMetadata ? (
										<div className="space-y-3">
											<div className="space-y-1.5">
												<Label htmlFor="playlist-detail-name">Name</Label>
												<Input
													id="playlist-detail-name"
													value={draftName}
													onChange={(event) => setDraftName(event.target.value)}
													disabled={isSaveLocked}
													maxLength={100}
												/>
												<FormMessage message={metadataErrors.name} />
											</div>
											<div className="space-y-1.5">
												<Label htmlFor="playlist-detail-description">
													Description
												</Label>
												<Textarea
													id="playlist-detail-description"
													rows={3}
													value={draftDescription}
													onChange={(event) =>
														setDraftDescription(event.target.value)
													}
													disabled={isSaveLocked}
													maxLength={500}
												/>
												<FormMessage message={metadataErrors.description} />
											</div>
											<PlaylistVisibilitySelector
												idPrefix="playlist-detail-visibility"
												value={draftVisibility}
												disabled={isSaveLocked}
												onChange={setDraftVisibility}
											/>
										</div>
									) : (
										<div className="space-y-1">
											<h1 className="text-[21px] font-semibold tracking-[-0.02em] leading-snug text-[var(--foreground)]">
												{playlist.name}
											</h1>
											<p className="text-sm text-[var(--muted-foreground)]">
												{playlist.description}
											</p>
										</div>
									)}

									<div className="flex flex-wrap items-center gap-2 pt-1">
										<p className="text-xs text-[var(--muted-foreground)]">
											{displayedVideos.length}{' '}
											{displayedVideos.length === 1 ? 'video' : 'videos'}
										</p>
										{!canEditMetadata ? (
											<PlaylistVisibilityBadge
												visibility={playlist.visibility}
											/>
										) : null}
									</div>
								</div>

								{isOwner ? (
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
									icon={<PlaylistIcon size={40} />}
									title="No videos in this playlist"
									description="Add videos to this playlist to watch them here."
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
