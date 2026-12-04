// src/components/theme/ThemeToggle.tsx
import { useState } from 'react';
import { CheckIcon } from '@/components/icons';
import { BottomSheet, BottomSheetItem } from '@/components/ui/bottom-sheet';
import { Button, buttonVariants } from '@/components/ui/button';
import {
	DropdownMenu,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useTheme } from '@/hooks/use-theme';
import { useIsMobile } from '@/hooks/useIsMobile';
import { ThemeIcon } from './ThemeIcon';
import { ThemeMenu } from './ThemeMenu';
import { THEME_OPTIONS } from './theme-options';

export function ThemeToggle() {
	const isMobile = useIsMobile();
	const [sheetOpen, setSheetOpen] = useState(false);
	const { theme, setTheme } = useTheme();

	if (isMobile) {
		return (
			<>
				<Button
					type="button"
					variant="outline"
					size="icon"
					aria-label="Toggle theme"
					aria-expanded={sheetOpen}
					aria-haspopup="dialog"
					onClick={() => setSheetOpen(true)}
					className="relative h-11 w-11 overflow-hidden border-border bg-background ring-offset-background transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-ring motion-reduce:transition-none"
				>
					<ThemeIcon />
					<span className="sr-only">Toggle theme</span>
				</Button>

				<BottomSheet
					open={sheetOpen}
					onOpenChange={setSheetOpen}
					title="Appearance"
					description="Choose a color theme for NovaPlay"
				>
					<div role="menu" aria-label="Theme options" className="space-y-1">
						{THEME_OPTIONS.map((item) => {
							const Icon = item.icon;
							const isActive = theme === item.value;

							return (
								<BottomSheetItem
									key={item.value}
									role="menuitemradio"
									aria-checked={isActive}
									active={isActive}
									onClick={() => {
										setTheme(item.value);
										setSheetOpen(false);
									}}
								>
									<Icon
										weight={isActive ? 'fill' : 'regular'}
										size={20}
										aria-hidden="true"
									/>
									<span className="flex-1">{item.label}</span>
									{isActive && (
										<CheckIcon
											size={18}
											weight="fill"
											className="text-foreground"
											aria-hidden="true"
										/>
									)}
								</BottomSheetItem>
							);
						})}
					</div>
				</BottomSheet>
			</>
		);
	}

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				className={buttonVariants({
					variant: 'outline',
					size: 'icon',
					className:
						'relative h-9 w-9 overflow-hidden border-border bg-background ring-offset-background transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-ring',
				})}
			>
				<ThemeIcon />
				<span className="sr-only">Toggle theme</span>
			</DropdownMenuTrigger>

			<ThemeMenu />
		</DropdownMenu>
	);
}
