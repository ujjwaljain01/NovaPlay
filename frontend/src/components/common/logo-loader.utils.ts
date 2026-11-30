export type LogoLoaderSize = 'xs' | 'sm' | 'md' | 'lg';
export type LogoLoaderPlacement = 'inline' | 'section' | 'page' | 'screen';

export interface LogoLoaderSizeStyle {
	wrapper: string;
	icon: string;
	ring: string;
}

export const LOGO_LOADER_SIZE_CLASSES: Record<
	LogoLoaderSize,
	LogoLoaderSizeStyle
> = {
	xs: {
		wrapper: 'h-4 w-4',
		icon: 'h-2.5 w-2.5',
		ring: 'border-[1.5px]',
	},
	sm: {
		wrapper: 'h-8 w-8',
		icon: 'h-4 w-4',
		ring: 'border-2',
	},
	md: {
		wrapper: 'h-12 w-12',
		icon: 'h-5 w-5',
		ring: 'border-2',
	},
	lg: {
		wrapper: 'h-16 w-16',
		icon: 'h-7 w-7',
		ring: 'border-[3px]',
	},
};

export const LOGO_LOADER_PLACEMENT_CLASSES: Record<
	LogoLoaderPlacement,
	string
> = {
	inline: 'inline-flex items-center justify-center',
	section: 'flex w-full items-center justify-center py-12',
	page: 'flex min-h-[calc(100vh-10rem)] w-full items-center justify-center',
	screen: 'flex min-h-screen w-full items-center justify-center',
};

export function getLogoLoaderSizeClasses(
	size: LogoLoaderSize = 'md',
): LogoLoaderSizeStyle {
	return LOGO_LOADER_SIZE_CLASSES[size];
}

export function getLogoLoaderPlacementClasses(
	placement: LogoLoaderPlacement = 'section',
): string {
	return LOGO_LOADER_PLACEMENT_CLASSES[placement];
}

export function getLogoLoaderAccessibilityProps({
	animate = true,
	ariaLabel,
}: {
	animate?: boolean;
	ariaLabel?: string;
}) {
	if (!animate) {
		return {
			role: undefined,
			'aria-live': undefined,
			'aria-label': ariaLabel,
		};
	}

	return {
		role: 'status' as const,
		'aria-live': 'polite' as const,
		'aria-label': ariaLabel ?? 'Loading',
	};
}
