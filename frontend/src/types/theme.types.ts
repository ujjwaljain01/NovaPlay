export type Theme = 'light' | 'dark' | 'night' | 'system';

export type ResolvedTheme = Exclude<Theme, 'system'>;

export const THEME_STORAGE_KEY = 'NovaPlay-theme';

export const SUPPORTED_THEMES = ['light', 'dark', 'night'] as const;
