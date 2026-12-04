import { useTheme as useNextTheme } from 'next-themes';
import type { ResolvedTheme, Theme } from '@/types/theme.types';

export function useTheme() {
	const {
		theme = 'system',
		resolvedTheme = 'light',
		setTheme,
		systemTheme,
		themes,
	} = useNextTheme();

	const activeTheme = (theme as Theme) || 'system';
	const activeResolved = (resolvedTheme as ResolvedTheme) || 'light';

	return {
		theme: activeTheme,
		resolvedTheme: activeResolved,
		setTheme: (nextTheme: Theme) => setTheme(nextTheme),
		systemTheme,
		themes,
		isDark: activeResolved === 'dark' || activeResolved === 'night',
		isNight: activeResolved === 'night',
		isLight: activeResolved === 'light',
		isSystem: activeTheme === 'system',
	};
}
