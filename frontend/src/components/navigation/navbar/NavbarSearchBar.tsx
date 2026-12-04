import type { FormEvent, KeyboardEvent, ReactNode, RefObject } from 'react';
import { MagnifyingGlassIcon, XIcon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export interface NavbarSearchBarProps {
	value: string;
	onChange: (value: string) => void;
	onSubmit: (event: FormEvent<HTMLFormElement>) => void;
	onClear: () => void;
	containerRef?: RefObject<HTMLDivElement | null>;
	inputRef?: RefObject<HTMLInputElement | null>;
	inputId?: string;
	listId?: string;
	activeDescendant?: string;
	dropdownOpen?: boolean;
	dropdown?: ReactNode;
	onOpen?: () => void;
	onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
	placeholder?: string;
	className?: string;
}

export function NavbarSearchBar({
	value,
	onChange,
	onSubmit,
	onClear,
	containerRef,
	inputRef,
	inputId,
	listId,
	activeDescendant,
	dropdownOpen = false,
	dropdown,
	onOpen,
	onKeyDown,
	placeholder = 'Search videos, posts, creators, and hashtags',
	className,
}: NavbarSearchBarProps) {
	return (
		<div ref={containerRef} className={cn('relative w-full max-w-[560px]', className)}>
			<form
				role="search"
				onSubmit={onSubmit}
				className="flex w-full items-center overflow-hidden rounded-[3px] border border-[var(--border)] bg-[var(--background)] transition-colors focus-within:border-[var(--ring)] focus-within:ring-2 focus-within:ring-[var(--ring)]/30"
			>
				<Input
					ref={inputRef}
					id={inputId}
					type="text"
					placeholder={placeholder}
					aria-label="Search"
					role="combobox"
					aria-autocomplete="list"
					aria-haspopup="listbox"
					aria-expanded={dropdownOpen}
					aria-controls={dropdownOpen ? listId : undefined}
					aria-activedescendant={activeDescendant}
					value={value}
					onFocus={onOpen}
					onClick={onOpen}
					onKeyDown={onKeyDown}
					onChange={(event) => onChange(event.target.value)}
					className="h-11 flex-1 rounded-[3px] border-0 bg-transparent pl-4 pr-1 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus-visible:border-transparent focus-visible:ring-0 md:h-10 dark:bg-transparent"
				/>

				{value.length === 0 ? (
					<kbd className="shortcut-keycap mr-2 hidden shrink-0 rounded-[2px] border border-[var(--border)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--muted-foreground)] lg:inline-flex">
						Ctrl/Cmd + K
					</kbd>
				) : null}

				{value.length > 0 ? (
					<button
						type="button"
						onClick={onClear}
						aria-label="Clear search"
						className="relative mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-[3px] text-[var(--muted-foreground)] transition-colors before:absolute before:-inset-1 before:content-[''] hover:bg-[var(--muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] md:h-7 md:w-7 md:before:hidden"
					>
						<XIcon size={16} weight="regular" />
					</button>
				) : null}

				<Button
					type="submit"
					variant="secondary"
					aria-label="Submit search"
					className="h-11 min-w-11 shrink-0 rounded-[3px] border-l border-[var(--border)] px-4 text-[var(--foreground)] hover:bg-[var(--accent)] md:h-10 md:min-w-0"
				>
					<MagnifyingGlassIcon size={20} />
				</Button>
			</form>
			{dropdownOpen ? dropdown : null}
		</div>
	);
}
