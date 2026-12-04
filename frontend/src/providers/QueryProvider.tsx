// src/providers/QueryProvider.tsx

import { useEffect, type PropsWithChildren } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { toast } from 'sonner';
import {
	networkStatusController,
	registerReconnectHandler,
} from '@/hooks/useNetworkStatus';

const queryClient = new QueryClient({
	defaultOptions: {
		queries: {
			retry: 1,

			refetchOnWindowFocus: false,

			refetchOnReconnect: true,

			staleTime: 1000 * 60 * 5,
		},

		mutations: {
			retry: 1,
			networkMode: 'always',
		},
	},
});

export function QueryProvider({ children }: PropsWithChildren) {
	useEffect(() => {
		registerReconnectHandler(() => {
			toast.success('Back online — syncing updates', {
				id: 'network-reconnect',
			});
		});
		networkStatusController.start();

		return () => {
			registerReconnectHandler(null);
			networkStatusController.stop();
		};
	}, []);

	return (
		<QueryClientProvider client={queryClient}>
			{children}
			<ReactQueryDevtools initialIsOpen={false} />
		</QueryClientProvider>
	);
}

export { queryClient };
