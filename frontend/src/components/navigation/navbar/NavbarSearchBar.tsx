import type { FormEvent, RefObject } from 'react';
import { MagnifyingGlassIcon, XIcon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export interface NavbarSearchBarProps {
	value: string;
	onChange: (value: string) => void;
	onSubmit: (event: FormEvent<HTMLFormElement>) => void;
	onClear: () => void;
	inputRef?: RefObject<HTMLInputElement | null>;
	autoFocus?: boolean;
	placeholder?: string;
	className?: string;
}

export function NavbarSearchBar({
	value,
	onChange,
	onSubmit,
	onClear,
	inputRef,
	autoFocus = false,
	placeholder = 'Search videos and tweets',
	className,
}: NavbarSearchBarProps) {
	return (
		<form
			role="search"
			onSubmit={onSubmit}
			className={cn(
				'flex w-full max-w-[560px] items-center overflow-hidden rounded-[3px] border border-[var(--border)] bg-[var(--background)] transition-colors focus-within:border-[var(--ring)] focus-within:ring-2 focus-within:ring-[var(--ring)]/30',
				className,
			)}
		>
			<Input
				ref={inputRef}
				type="text"
				autoFocus={autoFocus}
				placeholder={placeholder}
				aria-label="Search"
				value={value}
				onChange={(e) => onChange(e.target.value)}
				className="h-10 flex-1 rounded-[3px] border-0 bg-transparent pl-4 pr-1 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus-visible:border-transparent focus-visible:ring-0 dark:bg-transparent"
			/>

			{value.length === 0 ? (
				<kbd className="shortcut-keycap mr-2 hidden shrink-0 rounded-[2px] border border-[var(--border)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--muted-foreground)] lg:inline-flex">
					⌘/Ctrl K
				</kbd>
			) : null}

			{value.length > 0 ? (
				<button
					type="button"
					onClick={onClear}
					aria-label="Clear search"
					className="mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-[3px] text-[var(--muted-foreground)] transition-colors hover:bg-[var(--muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
				>
					<XIcon size={16} weight="bold" />
				</button>
			) : null}

			<Button
				type="submit"
				variant="secondary"
				aria-label="Submit search"
					className="h-10 shrink-0 rounded-[3px] border-l border-[var(--border)] px-4 text-[var(--foreground)] hover:bg-[var(--accent)]"
			>
				<MagnifyingGlassIcon size={20} />
			</Button>
		</form>
	);
}
