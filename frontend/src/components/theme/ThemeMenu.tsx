// src/components/theme/ThemeMenu.tsx
import type { RefObject } from 'react';
import { runThemeLiquidWipe } from '@/components/motion/theme-wipe';
import {
	MenuModalContent,
	MenuModalGroup,
	MenuModalLabel,
	MenuModalRadioGroup,
	MenuModalRadioItem,
	MenuModalSeparator,
} from '@/components/ui/menu-modal';
import { useTheme } from '@/hooks/use-theme';
import type { Theme } from '@/types/theme.types';
import { THEME_OPTIONS } from './theme-options';

export interface ThemeMenuProps {
	sourceRef?: RefObject<HTMLButtonElement | null>;
}

export function ThemeMenu({ sourceRef }: ThemeMenuProps) {
	const { theme, setTheme } = useTheme();

	const handleThemeChange = (value: string) => {
		const nextTheme = value as Theme;
		const sourceElement =
			sourceRef?.current ??
			(typeof document !== 'undefined'
				? document.querySelector<HTMLElement>(
						'[data-theme-toggle-trigger]',
					)
				: null);

		runThemeLiquidWipe({
			nextTheme,
			sourceElement,
			applyTheme: setTheme,
		});
	};

	return (
		<MenuModalContent
			align="end"
			sideOffset={8}
			aria-label="Theme options"
			className="w-48"
		>
			<MenuModalGroup>
				<MenuModalLabel>Appearance</MenuModalLabel>
			</MenuModalGroup>
			<MenuModalSeparator />
			<MenuModalRadioGroup value={theme} onValueChange={handleThemeChange}>
				{THEME_OPTIONS.map((item) => {
					const Icon = item.icon;
					const isActive = theme === item.value;

					return (
						<MenuModalRadioItem key={item.value} value={item.value}>
							<Icon
								weight={isActive ? 'fill' : 'regular'}
								size={18}
								className="size-[18px]"
								aria-hidden="true"
							/>
							<span>{item.label}</span>
						</MenuModalRadioItem>
					);
				})}
			</MenuModalRadioGroup>
		</MenuModalContent>
	);
}
