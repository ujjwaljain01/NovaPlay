import { MagnifyingGlassIcon } from '@/components/icons';

import { Button } from '@/components/ui/button';
import type { RefObject } from 'react';

interface SearchButtonProps {
	onClick: () => void;
	expanded: boolean;
	buttonRef?: RefObject<HTMLButtonElement | null>;
}

export function SearchButton({ onClick, expanded, buttonRef }: SearchButtonProps) {
	return (
		<Button
			ref={buttonRef}
			variant="ghost"
			size="icon"
			className="h-10 w-10 rounded-[3px] text-foreground hover:bg-(--sidebar-hover) md:hidden"
			aria-label="Open search"
			aria-expanded={expanded}
			onClick={onClick}
		>
			<MagnifyingGlassIcon size={20} />
		</Button>
	);
}
