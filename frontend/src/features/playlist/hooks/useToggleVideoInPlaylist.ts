import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { assertOnlineForMutation } from '@/hooks/useNetworkStatus';
import { isOfflineMutationError } from '@/lib/network-status';
import {
	addVideoToPlaylist,
	removeVideoFromPlaylist,
} from '../api/playlist.api';
import { playlistQueryKeys } from '../queries/playlist.query-keys';
import type { Playlist } from '../types/playlist.schemas';

export interface TogglePlaylistVideoInput {
	videoId: string;
	playlistId: string;
	playlistName?: string;
	isCurrentlySaved: boolean;
}

/**
 * Toggles a video's membership in a playlist with optimistic cache updates
 * on the user's playlists list query.
 */
export function useToggleVideoInPlaylist(userId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({
			videoId,
			playlistId,
			isCurrentlySaved,
		}: TogglePlaylistVideoInput) =>
			isCurrentlySaved
				? removeVideoFromPlaylist(videoId, playlistId)
				: addVideoToPlaylist(videoId, playlistId),

		onMutate: async ({ videoId, playlistId, isCurrentlySaved }) => {
			assertOnlineForMutation();
			if (!userId) return { previousPlaylists: undefined };

			const listKey = playlistQueryKeys.list(userId);
			await queryClient.cancelQueries({ queryKey: listKey });

			const previousPlaylists = queryClient.getQueryData<Playlist[]>(listKey);

			if (previousPlaylists) {
				queryClient.setQueryData<Playlist[]>(
					listKey,
					previousPlaylists.map((playlist) => {
						if (playlist._id !== playlistId) return playlist;
						const currentVideos = playlist.videos ?? [];
						const nextVideos = isCurrentlySaved
							? currentVideos.filter((id) => id !== videoId)
							: currentVideos.includes(videoId)
								? currentVideos
								: [...currentVideos, videoId];
						return {
							...playlist,
							videos: nextVideos,
							totalVideos: nextVideos.length,
						};
					}),
				);
			}

			return { previousPlaylists };
		},

		onSuccess: (_data, { playlistName, isCurrentlySaved }) => {
			const label = playlistName ? `"${playlistName}"` : 'playlist';
			toast.success(
				isCurrentlySaved
					? `Removed from ${label}`
					: `Saved to ${label}`,
			);
		},

		onError: (err, _variables, context) => {
			if (userId && context?.previousPlaylists) {
				queryClient.setQueryData(
					playlistQueryKeys.list(userId),
					context.previousPlaylists,
				);
			}
			if (isOfflineMutationError(err)) {
				return;
			}
			toast.error(
				err instanceof Error
					? err.message
					: 'Failed to update playlist',
			);
		},

		onSettled: (_data, error, { playlistId }) => {
			if (isOfflineMutationError(error)) {
				return;
			}
			void queryClient.invalidateQueries({
				queryKey: playlistQueryKeys.lists(),
			});
			void queryClient.invalidateQueries({
				queryKey: playlistQueryKeys.channels(),
			});
			void queryClient.invalidateQueries({
				queryKey: playlistQueryKeys.detail(playlistId),
			});
			void queryClient.invalidateQueries({
				queryKey: playlistQueryKeys.watchLater(),
			});
		},
	});
}
