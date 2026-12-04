import { GlobeIcon, LockIcon } from '@/components/icons';
import { FormMessage } from '@/components/form/FormMessage';
import { cn } from '@/lib/utils';
import type { PlaylistVisibility } from '../types/playlist.schemas';

interface PlaylistVisibilitySelectorProps {
	value: PlaylistVisibility;
	onChange: (visibility: PlaylistVisibility) => void;
	disabled?: boolean;
	idPrefix?: string;
	error?: string;
}

const VISIBILITY_OPTIONS: Array<{
	value: PlaylistVisibility;
	label: string;
	hint: string;
}> = [
	{
		value: 'private',
		label: 'Private',
		hint: 'Only visible in your library',
	},
	{
		value: 'public',
		label: 'Public',
		hint: 'Visible on your public channel',
	},
];

export function PlaylistVisibilitySelector({
	value,
	onChange,
	disabled = false,
	idPrefix = 'playlist-visibility',
	error,
}: PlaylistVisibilitySelectorProps) {
	return (
		<fieldset className="space-y-2">
			<legend className="text-sm font-medium text-[var(--foreground)]">
				Visibility
			</legend>
			<div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
				{VISIBILITY_OPTIONS.map((option) => {
					const isSelected = value === option.value;
					const optionId = `${idPrefix}-${option.value}`;
					return (
						<label
							key={option.value}
							htmlFor={optionId}
							className={cn(
								'flex cursor-pointer items-start gap-2.5 rounded-[3px] border p-3 transition-colors focus-within:ring-2 focus-within:ring-[var(--ring)]',
								disabled && 'cursor-not-allowed opacity-60',
								isSelected
									? 'border-[var(--foreground)] bg-[var(--accent)]'
									: 'border-[var(--border)] bg-[var(--background)] hover:bg-[var(--muted)]',
							)}
						>
							<input
								id={optionId}
								type="radio"
								name={`${idPrefix}-group`}
								value={option.value}
								checked={isSelected}
								disabled={disabled}
								onChange={() => onChange(option.value)}
								className="sr-only"
							/>
							<span
								data-radio-indicator
								className="mt-0.5 shrink-0 text-[var(--foreground)]"
							>
								{option.value === 'public' ? (
									<GlobeIcon size={16} aria-hidden="true" />
								) : (
									<LockIcon size={16} aria-hidden="true" />
								)}
							</span>
							<span className="min-w-0 space-y-0.5">
								<span className="block text-sm font-medium leading-tight text-[var(--foreground)]">
									{option.label}
								</span>
								<span className="block text-xs text-[var(--muted-foreground)]">
									{option.hint}
								</span>
							</span>
						</label>
					);
				})}
			</div>
			<FormMessage message={error} />
		</fieldset>
	);
}
