// src/components/theme/ThemeToggle.tsx
import { useRef } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { MenuModal, MenuModalTrigger } from '@/components/ui/menu-modal';
import { ThemeIcon } from './ThemeIcon';
import { ThemeMenu } from './ThemeMenu';

export function ThemeToggle() {
	const triggerRef = useRef<HTMLButtonElement | null>(null);

	return (
		<MenuModal>
			<MenuModalTrigger
				ref={triggerRef}
				data-theme-toggle-trigger=""
				aria-label="Toggle theme"
				className={buttonVariants({
					variant: 'outline',
					size: 'icon',
					className:
						'theme-wipe-source relative h-11 w-11 border-border bg-background ring-offset-background transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-ring motion-reduce:transition-none lg:h-9 lg:w-9',
				})}
			>
				<span className="pointer-events-none relative flex h-full w-full items-center justify-center overflow-hidden rounded-[inherit]">
					<ThemeIcon />
				</span>
			</MenuModalTrigger>

			<ThemeMenu sourceRef={triggerRef} />
		</MenuModal>
	);
}
