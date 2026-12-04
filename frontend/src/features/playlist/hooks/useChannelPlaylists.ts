import { useQuery } from '@tanstack/react-query';
import { getChannelPlaylists } from '../api/playlist.api';
import { playlistQueryKeys } from '../queries/playlist.query-keys';

export function useChannelPlaylists(userId: string) {
	return useQuery({
		queryKey: playlistQueryKeys.channel(userId),
		queryFn: () => getChannelPlaylists(userId),
		enabled: Boolean(userId),
		staleTime: 1000 * 60 * 5,
	});
}
