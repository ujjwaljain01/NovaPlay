import { ThemeProvider as NextThemesProvider } from 'next-themes';
import type { PropsWithChildren } from 'react';
import { SUPPORTED_THEMES, THEME_STORAGE_KEY } from '@/types/theme.types';

export function ThemeProvider({ children }: PropsWithChildren) {
	return (
		<NextThemesProvider
			attribute={['data-theme', 'class']}
			defaultTheme="system"
			enableSystem
			enableColorScheme={false}
			disableTransitionOnChange
			storageKey={THEME_STORAGE_KEY}
			themes={[...SUPPORTED_THEMES]}
		>
			{children}
		</NextThemesProvider>
	);
}
