import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@/features/auth/auth.store';
import { getChannelPlaylists } from '../api/playlist.api';
import { playlistQueryKeys } from '../queries/playlist.query-keys';

export function useChannelPlaylists(userId: string, isOwnChannel = false) {
	const authLoading = useAuthStore((state) => state.isLoading);
	const scope = isOwnChannel ? 'owner' : 'public';

	const query = useQuery({
		queryKey: playlistQueryKeys.channel(userId, scope),
		queryFn: () => getChannelPlaylists(userId),
		enabled: Boolean(userId) && !authLoading,
		staleTime: 1000 * 60 * 5,
	});

	return {
		...query,
		isLoading: authLoading || query.isLoading,
	};
}
