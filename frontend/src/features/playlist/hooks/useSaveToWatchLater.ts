import { useCallback, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { toast } from 'sonner';
import { useAuthStore } from '@/features/auth/auth.store';
import { assertOnlineForMutation } from '@/hooks/useNetworkStatus';
import { isOfflineMutationError } from '@/lib/network-status';
import { addVideoToPlaylist, getWatchLaterPlaylist } from '../api/playlist.api';
import { playlistQueryKeys } from '../queries/playlist.query-keys';
import type {
	Playlist,
	PlaylistDetail,
	PlaylistVideoStub,
} from '../types/playlist.schemas';
import {
	addVideoToPlaylistDetailOptimistically,
	addVideoToPlaylistListOptimistically,
	buildFallbackWatchLaterStub,
} from '../utils/watch-later-optimistic';

export type SaveToWatchLaterInput =
	| string
	| {
			videoId: string;
			video?: Partial<PlaylistVideoStub>;
	  };

interface SaveToWatchLaterContext {
	videoId: string;
	userId: string;
	watchLaterId?: string;
	previousWatchLater?: PlaylistDetail;
	previousUserPlaylists?: Playlist[];
	previousDetail?: PlaylistDetail;
}

function normalizeWatchLaterInput(input: SaveToWatchLaterInput) {
	if (typeof input === 'string') {
		return { videoId: input, video: undefined };
	}
	return input;
}

export function useSaveToWatchLater() {
	const queryClient = useQueryClient();
	const inFlightVideoIdsRef = useRef<Set<string>>(new Set());

	const mutation = useMutation({
		mutationFn: async (input: SaveToWatchLaterInput) => {
			const { videoId } = normalizeWatchLaterInput(input);
			const cachedWatchLater = queryClient.getQueryData<PlaylistDetail>(
				playlistQueryKeys.watchLater(),
			);

			const watchLater =
				cachedWatchLater ??
				(await queryClient.fetchQuery<PlaylistDetail>({
					queryKey: playlistQueryKeys.watchLater(),
					queryFn: getWatchLaterPlaylist,
				}));

			return addVideoToPlaylist(videoId, watchLater._id);
		},
		onMutate: async (
			input,
		): Promise<SaveToWatchLaterContext | undefined> => {
			assertOnlineForMutation();

			const { isAuthenticated, user } = useAuthStore.getState();
			if (!isAuthenticated || !user?._id) {
				throw new Error('Sign in to save videos to Watch Later');
			}

			const { videoId, video } = normalizeWatchLaterInput(input);
			const userId = user._id;
			const watchLaterKey = playlistQueryKeys.watchLater();
			const listKey = playlistQueryKeys.list(userId);

			await Promise.all([
				queryClient.cancelQueries({ queryKey: watchLaterKey }),
				queryClient.cancelQueries({ queryKey: listKey }),
			]);

			const previousWatchLater =
				queryClient.getQueryData<PlaylistDetail>(watchLaterKey);
			const previousUserPlaylists =
				queryClient.getQueryData<Playlist[]>(listKey);
			const watchLaterId =
				previousWatchLater?._id ??
				previousUserPlaylists?.find((p) => p.systemType === 'watch_later')
					?._id;
			const detailKey = watchLaterId
				? playlistQueryKeys.detail(watchLaterId)
				: null;

			if (detailKey) {
				await queryClient.cancelQueries({ queryKey: detailKey });
			}

			const previousDetail = detailKey
				? queryClient.getQueryData<PlaylistDetail>(detailKey)
				: undefined;

			const stub = buildFallbackWatchLaterStub(videoId, video);

			if (previousWatchLater) {
				queryClient.setQueryData<PlaylistDetail>(watchLaterKey, (old) =>
					addVideoToPlaylistDetailOptimistically(old, stub),
				);
			}

			if (detailKey && previousDetail) {
				queryClient.setQueryData<PlaylistDetail>(detailKey, (old) =>
					addVideoToPlaylistDetailOptimistically(old, stub),
				);
			}

			if (previousUserPlaylists) {
				queryClient.setQueryData<Playlist[]>(listKey, (old) =>
					addVideoToPlaylistListOptimistically(
						old,
						videoId,
						watchLaterId,
						video?.thumbnailUrl ?? undefined,
					),
				);
			}

			return {
				videoId,
				userId,
				watchLaterId,
				previousWatchLater,
				previousUserPlaylists,
				previousDetail,
			};
		},
		onSuccess: () => {
			toast.success('Saved to Watch Later');
		},
		onError: (
			err: AxiosError<{ message?: string }> | Error,
			_input,
			context,
		) => {
			if (context) {
				if (context.previousWatchLater !== undefined) {
					queryClient.setQueryData(
						playlistQueryKeys.watchLater(),
						context.previousWatchLater,
					);
				}
				if (context.previousUserPlaylists !== undefined && context.userId) {
					queryClient.setQueryData(
						playlistQueryKeys.list(context.userId),
						context.previousUserPlaylists,
					);
				}
				if (context.previousDetail !== undefined && context.watchLaterId) {
					queryClient.setQueryData(
						playlistQueryKeys.detail(context.watchLaterId),
						context.previousDetail,
					);
				}
			}

			if (isOfflineMutationError(err)) {
				return;
			}

			if ('response' in err && err.response?.status === 409) {
				toast.info('Video is already in Watch Later');
				return;
			}

			const axiosMessage =
				'response' in err ? err.response?.data?.message : undefined;
			toast.error(
				axiosMessage || err.message || 'Failed to save video to Watch Later',
			);
		},
		onSettled: (_data, error, input, context) => {
			const { videoId } = normalizeWatchLaterInput(input);
			inFlightVideoIdsRef.current.delete(videoId);

			if (isOfflineMutationError(error)) {
				return;
			}

			void queryClient.invalidateQueries({
				queryKey: playlistQueryKeys.watchLater(),
			});
			void queryClient.invalidateQueries({
				queryKey: playlistQueryKeys.lists(),
			});
			void queryClient.invalidateQueries({
				queryKey: playlistQueryKeys.channels(),
			});
			if (context?.watchLaterId) {
				void queryClient.invalidateQueries({
					queryKey: playlistQueryKeys.detail(context.watchLaterId),
				});
			}
		},
	});

	const mutate: typeof mutation.mutate = useCallback(
		(input, options) => {
			const { isAuthenticated } = useAuthStore.getState();
			if (!isAuthenticated) {
				toast.info('Sign in to save videos to Watch Later');
				return;
			}
			const { videoId } = normalizeWatchLaterInput(input);
			if (!videoId || inFlightVideoIdsRef.current.has(videoId)) {
				return;
			}
			inFlightVideoIdsRef.current.add(videoId);
			mutation.mutate(input, options);
		},
		[mutation],
	);

	const mutateAsync: typeof mutation.mutateAsync = useCallback(
		async (input, options) => {
			const { isAuthenticated } = useAuthStore.getState();
			if (!isAuthenticated) {
				toast.info('Sign in to save videos to Watch Later');
				throw new Error('Sign in to save videos to Watch Later');
			}
			const { videoId } = normalizeWatchLaterInput(input);
			if (!videoId || inFlightVideoIdsRef.current.has(videoId)) {
				throw new Error('Save to Watch Later already in progress');
			}
			inFlightVideoIdsRef.current.add(videoId);
			return mutation.mutateAsync(input, options);
		},
		[mutation],
	);

	return {
		...mutation,
		mutate,
		mutateAsync,
	};
}
