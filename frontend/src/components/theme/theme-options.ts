import {
	DesktopIcon,
	MoonIcon,
	MoonStarsIcon,
	SunDimIcon,
} from '@/components/icons';

export const THEME_OPTIONS = [
	{
		label: 'Light',
		value: 'light',
		icon: SunDimIcon,
	},
	{
		label: 'Dark',
		value: 'dark',
		icon: MoonIcon,
	},
	{
		label: 'Night',
		value: 'night',
		icon: MoonStarsIcon,
	},
	{
		label: 'System',
		value: 'system',
		icon: DesktopIcon,
	},
] as const;
