import { useState } from 'react';
import {
	GlobeIcon,
	LockIcon,
	PlaylistIcon,
	PlusIcon,
} from '@/components/icons';
import { ConfirmDeleteModal } from '@/components/common/ConfirmDeleteModal';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingTransition } from '@/components/common/LoadingTransition';
import { QueryErrorState } from '@/components/common/QueryErrorState';
import { RubberBandGridContainer } from '@/components/motion';
import { Button } from '@/components/ui/button';
import { CONTENT_GRID_CLASSES } from '@/constants/content-grid';
import { useAuthStore } from '@/features/auth/auth.store';
import { PlaylistCard } from '@/features/playlist/components/PlaylistCard';
import { PlaylistCreateDialog } from '@/features/playlist/components/PlaylistCreateDialog';
import { PlaylistGridSkeleton } from '@/features/playlist/components/PlaylistGridSkeleton';
import { useCreatePlaylist } from '@/features/playlist/hooks/useCreatePlaylist';
import { useDeletePlaylist } from '@/features/playlist/hooks/useDeletePlaylist';
import { usePlaylists } from '@/features/playlist/hooks/usePlaylists';
import type { Playlist } from '@/features/playlist/types/playlist.schemas';
import {
	filterPlaylistsByVisibility,
	getPlaylistVisibilityCounts,
	type PlaylistVisibilityFilter,
} from '@/features/playlist/utils/playlist-visibility.utils';
import { cn } from '@/lib/utils';

const VISIBILITY_FILTERS: Array<{
	value: PlaylistVisibilityFilter;
	label: string;
}> = [
	{ value: 'all', label: 'All' },
	{ value: 'public', label: 'Public' },
	{ value: 'private', label: 'Private' },
];

export default function PlaylistsPage() {
	const userId = useAuthStore((s) => s.user?._id ?? '');
	const {
		data: playlists = [],
		isLoading,
		isError,
		isFetching,
		refetch,
	} = usePlaylists(userId);
	const createMutation = useCreatePlaylist();
	const deleteMutation = useDeletePlaylist();

	const [createOpen, setCreateOpen] = useState(false);
	const [deletingPlaylist, setDeletingPlaylist] = useState<Playlist | null>(
		null,
	);
	const [visibilityFilter, setVisibilityFilter] =
		useState<PlaylistVisibilityFilter>('all');

	const visibilityCounts = getPlaylistVisibilityCounts(playlists);
	const filteredPlaylists = filterPlaylistsByVisibility(
		playlists,
		visibilityFilter,
	);

	return (
		<ErrorBoundary>
			<RubberBandGridContainer className="mx-auto max-w-[1440px] space-y-6 px-6 py-6 xl:px-8">
				<header className="flex flex-wrap items-center justify-between gap-4">
					<div className="space-y-1">
						<h1 className="text-[21px] font-semibold tracking-[-0.02em] leading-snug text-[var(--foreground)]">
							Playlists
						</h1>
						<p className="text-sm text-[var(--muted-foreground)]">
							Create and manage your video collections.
						</p>
					</div>

					<Button
						onClick={() => setCreateOpen(true)}
						size="sm"
						className="gap-1.5 rounded-[3px] active:!bg-[var(--background)] active:!text-[var(--foreground)]"
					>
						<PlusIcon size={16} />
						<span>New playlist</span>
					</Button>
				</header>

				{!isLoading && !isError && playlists.length > 0 ? (
					<div
						role="group"
						aria-label="Filter playlists by visibility"
						className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] pb-3"
					>
						{VISIBILITY_FILTERS.map((filterOption) => {
							const isActive = visibilityFilter === filterOption.value;
							const count = visibilityCounts[filterOption.value];

							return (
								<button
									key={filterOption.value}
									type="button"
									aria-pressed={isActive}
									onClick={() => setVisibilityFilter(filterOption.value)}
									className={cn(
										'inline-flex items-center gap-1.5 rounded-[3px] border px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]',
										isActive
											? 'border-[var(--foreground)] bg-[var(--accent)] text-[var(--foreground)]'
											: 'border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]',
									)}
								>
									{filterOption.value === 'public' ? (
										<GlobeIcon size={14} aria-hidden="true" />
									) : filterOption.value === 'private' ? (
										<LockIcon size={14} aria-hidden="true" />
									) : null}
									<span>{filterOption.label}</span>
									<span className="tabular-numerics text-xs text-[var(--muted-foreground)]">
										({count})
									</span>
								</button>
							);
						})}
					</div>
				) : null}

				<LoadingTransition
					isLoading={isLoading}
					size="lg"
					placement="page"
					ariaLabel="Loading playlists"
					loader={<PlaylistGridSkeleton count={6} ariaLabel="Loading playlists" />}
				>
					{isError ? (
						<QueryErrorState
							icon={<PlaylistIcon size={24} aria-hidden="true" />}
							title="Unable to load playlists"
							description="Please check your connection and try again."
							isRetrying={isFetching}
							onRetry={() => void refetch()}
						/>
					) : playlists.length === 0 ? (
						<EmptyState
							icon={<PlaylistIcon size={40} />}
							title="No playlists yet"
							description="Create your first playlist to organize videos."
							action={
								<Button
									onClick={() => setCreateOpen(true)}
									size="sm"
									className="gap-1.5 rounded-[3px] active:!bg-[var(--background)] active:!text-[var(--foreground)]"
								>
									<PlusIcon size={16} />
									<span>Create playlist</span>
								</Button>
							}
						/>
					) : filteredPlaylists.length === 0 ? (
						<EmptyState
							icon={
								visibilityFilter === 'public' ? (
									<GlobeIcon size={40} />
								) : (
									<LockIcon size={40} />
								)
							}
							title={
								visibilityFilter === 'public'
									? 'No public playlists'
									: 'No private playlists'
							}
							description={
								visibilityFilter === 'public'
									? 'You have no public playlists yet. Public playlists appear on your channel page.'
									: 'You have no private playlists.'
							}
							action={
								<Button
									type="button"
									variant="outline"
									size="sm"
									onClick={() => setVisibilityFilter('all')}
									className="rounded-[3px]"
								>
									Show all playlists
								</Button>
							}
						/>
					) : (
						<div className={CONTENT_GRID_CLASSES.PLAYLIST}>
							{filteredPlaylists.map((playlist) => (
								<PlaylistCard
									key={playlist._id}
									_id={playlist._id}
									name={playlist.name}
									description={playlist.description}
									totalVideos={playlist.totalVideos}
									thumbnailUrl={playlist.thumbnailUrl}
									visibility={playlist.visibility}
									isSystem={playlist.isSystem}
									onDelete={
										playlist.isSystem
											? undefined
											: () => setDeletingPlaylist(playlist)
									}
								/>
							))}
						</div>
					)}
				</LoadingTransition>

				<PlaylistCreateDialog
					open={createOpen}
					onOpenChange={setCreateOpen}
					isPending={createMutation.isPending}
					onSubmit={(values) => {
						createMutation.mutate(values, {
							onSuccess: () => setCreateOpen(false),
						});
					}}
				/>

				<ConfirmDeleteModal
					open={!!deletingPlaylist}
					onOpenChange={(open) => {
						if (!open) setDeletingPlaylist(null);
					}}
					title="Delete playlist"
					description="This playlist will be removed from your library. You can undo for 5 seconds after deleting."
					itemPreview={deletingPlaylist?.name}
					isPending={deleteMutation.isPending}
					onConfirm={() => {
						if (!deletingPlaylist) return;
						deleteMutation.mutate(deletingPlaylist._id, {
							onSuccess: () => setDeletingPlaylist(null),
						});
					}}
				/>
			</RubberBandGridContainer>
		</ErrorBoundary>
	);
}
