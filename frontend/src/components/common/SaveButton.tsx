import {
	useState,
	type ComponentPropsWithoutRef,
	type ReactNode,
} from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type SaveButtonVisualState = 'idle' | 'saving' | 'saved';
type PulseSlot = 'a' | 'b';

export interface SaveButtonProps
	extends Omit<ComponentPropsWithoutRef<typeof Button>, 'children'> {
	/** Whether the save operation is currently in flight. */
	isPending?: boolean;
	/** Whether the item or form is in the saved state. */
	isSaved?: boolean;
	/** Label displayed while idle. Defaults to "Save". */
	idleLabel?: string;
	/** Label displayed while saving. Defaults to "Saving...". */
	pendingLabel?: string;
	/** Label displayed once saved. Defaults to "Saved". */
	savedLabel?: string;
	/** Optional icon displayed alongside the idle label. */
	idleIcon?: ReactNode;
	/** Screen reader announcement when transitioning to the saved state. */
	savedAnnouncement?: string;
}

function SaveCheckmark({ size }: { size: number }) {
	return (
		<svg
			width={size}
			height={size}
			viewBox="0 0 16 16"
			fill="none"
			aria-hidden="true"
			className="shrink-0"
		>
			<path
				data-slot="save-button-check"
				d="M3.25 8.5L6.5 11.75L12.75 4.75"
				pathLength={100}
				stroke="currentColor"
				strokeWidth="2.1"
				strokeLinecap="round"
				strokeLinejoin="round"
			/>
		</svg>
	);
}

/**
 * Universal save action button that transitions smoothly from idle -> saving -> saved,
 * shifting to the semantic green success surface with a stroke-drawn checkmark,
 * one-shot settle pulse + expanding ring, and vertical text swap ("Save" -> "Saved").
 */
export function SaveButton({
	isPending = false,
	isSaved = false,
	idleLabel = 'Save',
	pendingLabel = 'Saving...',
	savedLabel = 'Saved',
	idleIcon,
	savedAnnouncement,
	variant = 'default',
	size = 'default',
	disabled = false,
	className,
	'aria-label': ariaLabel,
	'aria-live': _ariaLive,
	...props
}: SaveButtonProps) {
	void _ariaLive;

	const state: SaveButtonVisualState = isPending
		? 'saving'
		: isSaved
			? 'saved'
			: 'idle';

	const [prevState, setPrevState] = useState<SaveButtonVisualState>(state);
	const [pulseSlot, setPulseSlot] = useState<PulseSlot | undefined>(undefined);
	const [drawSlot, setDrawSlot] = useState<PulseSlot | undefined>(undefined);
	const [announcement, setAnnouncement] = useState('');

	if (state !== prevState) {
		setPrevState(state);

		if (state === 'saved' && prevState !== 'saved') {
			setPulseSlot((slot) => (slot === 'a' ? 'b' : 'a'));
			setDrawSlot((slot) => (slot === 'a' ? 'b' : 'a'));
			setAnnouncement(savedAnnouncement ?? `${savedLabel}.`);
		} else if (state === 'saving' && prevState !== 'saving') {
			setAnnouncement(pendingLabel);
		} else if (state === 'idle' && prevState === 'saved') {
			setPulseSlot(undefined);
			setDrawSlot(undefined);
			setAnnouncement('');
		}
	}

	const iconSize = size === 'xs' || size === 'sm' ? 14 : 16;

	return (
		<Button
			{...props}
			variant={variant}
			size={size}
			disabled={disabled || isPending}
			aria-busy={isPending || undefined}
			aria-label={ariaLabel}
			data-slot="save-button"
			data-state={state}
			data-pulse={state === 'saved' ? pulseSlot : undefined}
			data-draw={state === 'saved' ? drawSlot : undefined}
			className={cn(
				'relative isolate overflow-visible rounded-[3px] border border-transparent',
				variant === 'outline' && 'border-border dark:border-input',
				className,
			)}
		>
			<span data-slot="save-button-ring" aria-hidden="true" />

			<span className="inline-grid items-center justify-items-center">
				<span
					data-slot="save-button-layer"
					aria-hidden={state !== 'idle' || undefined}
					className={cn(
						'col-start-1 row-start-1 inline-flex items-center justify-center gap-1.5 whitespace-nowrap',
						state === 'idle'
							? 'translate-y-0 opacity-100'
							: '-translate-y-1.5 opacity-0 pointer-events-none',
					)}
				>
					{idleIcon}
					<span>{idleLabel}</span>
				</span>

				<span
					data-slot="save-button-layer"
					aria-hidden={state !== 'saving' || undefined}
					className={cn(
						'col-start-1 row-start-1 inline-flex items-center justify-center gap-1.5 whitespace-nowrap',
						state === 'saving'
							? 'translate-y-0 opacity-100'
							: state === 'saved'
								? '-translate-y-1.5 opacity-0 pointer-events-none'
								: 'translate-y-1.5 opacity-0 pointer-events-none',
					)}
				>
					<span
						aria-hidden="true"
						className="size-3.5 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none"
					/>
					<span>{pendingLabel}</span>
				</span>

				<span
					data-slot="save-button-layer"
					aria-hidden={state !== 'saved' || undefined}
					className={cn(
						'col-start-1 row-start-1 inline-flex items-center justify-center gap-1.5 whitespace-nowrap',
						state === 'saved'
							? 'translate-y-0 opacity-100'
							: 'translate-y-1.5 opacity-0 pointer-events-none',
					)}
				>
					<SaveCheckmark size={iconSize} />
					<span>{savedLabel}</span>
				</span>
			</span>

			<span className="sr-only" aria-live="polite" aria-atomic="true">
				{announcement}
			</span>
		</Button>
	);
}
