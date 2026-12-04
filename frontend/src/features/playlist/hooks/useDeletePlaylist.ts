import { useCallback } from 'react';
import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import { API } from '@/api';
import {
	dispatchKeepaliveDelete,
	useUndoableDelete,
} from '@/hooks/useUndoableDelete';
import { deletePlaylist } from '../api/playlist.api';
import { playlistQueryKeys } from '../queries/playlist.query-keys';
import type {
	Playlist,
	PublicChannelPlaylist,
} from '../types/playlist.schemas';

export function useDeletePlaylist() {
	const queryClient = useQueryClient();
	const { scheduleDelete } = useUndoableDelete();

	const mutate = useCallback(
		(playlistId: string, options?: { onSuccess?: () => void }) => {
			if (!playlistId) return;

			let previousLists: Array<[QueryKey, Playlist[] | undefined]> = [];
			let previousChannels: Array<
				[QueryKey, PublicChannelPlaylist[] | undefined]
			> = [];

			const scheduled = scheduleDelete({
				key: `playlist:${playlistId}`,
				toastMessage: 'Playlist deleted',
				undoToastMessage: 'Playlist restored',
				errorToastMessage: 'Failed to delete playlist',
				applyOptimistic: () => {
					void queryClient.cancelQueries({
						queryKey: playlistQueryKeys.lists(),
					});
					void queryClient.cancelQueries({
						queryKey: playlistQueryKeys.channels(),
					});

					previousLists = queryClient.getQueriesData<Playlist[]>({
						queryKey: playlistQueryKeys.lists(),
					});
					previousChannels = queryClient.getQueriesData<
						PublicChannelPlaylist[]
					>({
						queryKey: playlistQueryKeys.channels(),
					});

					queryClient.setQueriesData<Playlist[]>(
						{ queryKey: playlistQueryKeys.lists() },
						(old) =>
							old ? old.filter((playlist) => playlist._id !== playlistId) : old,
					);
					queryClient.setQueriesData<PublicChannelPlaylist[]>(
						{ queryKey: playlistQueryKeys.channels() },
						(old) =>
							old ? old.filter((playlist) => playlist._id !== playlistId) : old,
					);
				},
				restore: () => {
					for (const [key, data] of previousLists) {
						queryClient.setQueryData(key, data);
					}
					for (const [key, data] of previousChannels) {
						queryClient.setQueryData(key, data);
					}
				},
				commit: () => deletePlaylist(playlistId),
				flushOnUnload: () => {
					dispatchKeepaliveDelete(API.playlist.delete(playlistId), 'DELETE');
				},
				invalidate: () => {
					void queryClient.invalidateQueries({
						queryKey: playlistQueryKeys.lists(),
					});
					void queryClient.invalidateQueries({
						queryKey: playlistQueryKeys.channels(),
					});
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
