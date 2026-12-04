import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { API } from '@/api';
import { useAuthStore } from '@/features/auth/auth.store';
import {
	dispatchKeepaliveDelete,
	useUndoableDelete,
} from '@/hooks/useUndoableDelete';
import { removeVideoFromPlaylist } from '../api/playlist.api';
import { playlistQueryKeys } from '../queries/playlist.query-keys';
import type { Playlist, PlaylistDetail } from '../types/playlist.schemas';

export interface RemovePlaylistVideoInput {
	videoId: string;
	playlistId: string;
}

export interface RemovePlaylistVideoOptions {
	onSuccess?: () => void;
	onError?: (err: unknown) => void;
	onUndo?: () => void;
}

export function useRemoveVideoFromPlaylist() {
	const queryClient = useQueryClient();
	const { scheduleDelete } = useUndoableDelete();

	const mutate = useCallback(
		(
			{ videoId, playlistId }: RemovePlaylistVideoInput,
			options?: RemovePlaylistVideoOptions,
		) => {
			if (!videoId || !playlistId) return;

			const userId = useAuthStore.getState().user?._id ?? '';
			const detailKey = playlistQueryKeys.detail(playlistId);
			const watchLaterKey = playlistQueryKeys.watchLater();
			const listKey = userId ? playlistQueryKeys.list(userId) : null;

			let previousDetail: PlaylistDetail | undefined;
			let previousWatchLater: PlaylistDetail | undefined;
			let previousUserPlaylists: Playlist[] | undefined;

			const scheduled = scheduleDelete({
				key: `playlist-video:${playlistId}:${videoId}`,
				toastMessage: 'Video removed from playlist',
				undoToastMessage: 'Video restored to playlist',
				errorToastMessage: 'Failed to remove video from playlist',
				applyOptimistic: () => {
					void queryClient.cancelQueries({ queryKey: detailKey });
					void queryClient.cancelQueries({ queryKey: watchLaterKey });
					if (listKey) {
						void queryClient.cancelQueries({ queryKey: listKey });
					}

					previousDetail = queryClient.getQueryData<PlaylistDetail>(detailKey);
					previousWatchLater =
						queryClient.getQueryData<PlaylistDetail>(watchLaterKey);
					previousUserPlaylists = listKey
						? queryClient.getQueryData<Playlist[]>(listKey)
						: undefined;

					if (previousDetail) {
						queryClient.setQueryData<PlaylistDetail>(detailKey, {
							...previousDetail,
							videos: previousDetail.videos.filter((v) => v._id !== videoId),
						});
					}

					if (previousWatchLater && previousWatchLater._id === playlistId) {
						queryClient.setQueryData<PlaylistDetail>(watchLaterKey, {
							...previousWatchLater,
							videos: previousWatchLater.videos.filter(
								(v) => v._id !== videoId,
							),
						});
					}

					if (listKey && previousUserPlaylists) {
						queryClient.setQueryData<Playlist[]>(
							listKey,
							previousUserPlaylists.map((playlist) => {
								if (playlist._id !== playlistId) return playlist;
								const nextVideos = (playlist.videos ?? []).filter(
									(id) => id !== videoId,
								);
								return {
									...playlist,
									videos: nextVideos,
									totalVideos: nextVideos.length,
								};
							}),
						);
					}
				},
				restore: () => {
					if (previousDetail !== undefined) {
						queryClient.setQueryData(detailKey, previousDetail);
					}
					if (previousWatchLater !== undefined) {
						queryClient.setQueryData(watchLaterKey, previousWatchLater);
					}
					if (listKey && previousUserPlaylists !== undefined) {
						queryClient.setQueryData(listKey, previousUserPlaylists);
					}
					options?.onError?.(new Error('Restored'));
				},
				onUndoRestore: () => {
					options?.onUndo?.();
				},
				commit: () => removeVideoFromPlaylist(videoId, playlistId),
				flushOnUnload: () => {
					dispatchKeepaliveDelete(
						API.playlist.removeVideo(videoId, playlistId),
						'PATCH',
					);
				},
				invalidate: () => {
					void queryClient.invalidateQueries({
						queryKey: playlistQueryKeys.lists(),
					});
					void queryClient.invalidateQueries({
						queryKey: playlistQueryKeys.channels(),
					});
					void queryClient.invalidateQueries({ queryKey: detailKey });
					void queryClient.invalidateQueries({ queryKey: watchLaterKey });
				},
			});

			if (scheduled) {
				options?.onSuccess?.();
			}
		},
		[queryClient, scheduleDelete],
	);

	return {
		mutate,
		isPending: false,
	};
}
