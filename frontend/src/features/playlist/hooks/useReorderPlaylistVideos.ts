import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { reorderPlaylistVideos } from '../api/playlist.api';
import { playlistQueryKeys } from '../queries/playlist.query-keys';
import type {
	PlaylistDetail,
	PlaylistVideoStub,
} from '../types/playlist.schemas';
import { applyOptimisticPlaylistOrder } from '../utils/playlist-reorder.utils';

export interface ReorderPlaylistVideosInput {
	playlistId: string;
	videos: PlaylistVideoStub[];
}

export function useReorderPlaylistVideos() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({ playlistId, videos }: ReorderPlaylistVideosInput) =>
			reorderPlaylistVideos(
				playlistId,
				videos.map((video) => video._id),
			),

		onMutate: async ({ playlistId, videos }) => {
			await Promise.all([
				queryClient.cancelQueries({
					queryKey: playlistQueryKeys.detail(playlistId),
				}),
				queryClient.cancelQueries({
					queryKey: playlistQueryKeys.watchLater(),
				}),
			]);

			const previousDetail = queryClient.getQueryData<PlaylistDetail>(
				playlistQueryKeys.detail(playlistId),
			);
			const previousWatchLater = queryClient.getQueryData<PlaylistDetail>(
				playlistQueryKeys.watchLater(),
			);

			if (previousDetail) {
				queryClient.setQueryData<PlaylistDetail>(
					playlistQueryKeys.detail(playlistId),
					applyOptimisticPlaylistOrder(previousDetail, playlistId, videos),
				);
			}

			if (previousWatchLater && previousWatchLater._id === playlistId) {
				queryClient.setQueryData<PlaylistDetail>(
					playlistQueryKeys.watchLater(),
					applyOptimisticPlaylistOrder(previousWatchLater, playlistId, videos),
				);
			}

			return { previousDetail, previousWatchLater, playlistId };
		},

		onError: (err, _variables, context) => {
			if (context?.previousDetail) {
				queryClient.setQueryData(
					playlistQueryKeys.detail(context.playlistId),
					context.previousDetail,
				);
			}
			if (context?.previousWatchLater) {
				queryClient.setQueryData(
					playlistQueryKeys.watchLater(),
					context.previousWatchLater,
				);
			}
			toast.error(err.message || 'Failed to reorder playlist videos');
		},

		onSettled: (_data, _error, { playlistId }) => {
			queryClient.invalidateQueries({ queryKey: playlistQueryKeys.lists() });
			queryClient.invalidateQueries({ queryKey: playlistQueryKeys.channels() });
			queryClient.invalidateQueries({
				queryKey: playlistQueryKeys.detail(playlistId),
			});
			queryClient.invalidateQueries({
				queryKey: playlistQueryKeys.watchLater(),
			});
		},
	});
}
