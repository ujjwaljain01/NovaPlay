import { ClockCounterClockwiseIcon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface DraftStatusBannerProps {
	visible: boolean;
	note?: string;
	onDiscard: () => void;
	disabled?: boolean;
	className?: string;
}

export function DraftStatusBanner({
	visible,
	note,
	onDiscard,
	disabled = false,
	className,
}: DraftStatusBannerProps) {
	if (!visible) {
		return null;
	}

	return (
		<div
			role="status"
			aria-live="polite"
			className={cn(
				'flex flex-wrap items-center justify-between gap-2 rounded-[3px] border border-[var(--border)] bg-[var(--secondary)]/70 px-3 py-2 text-xs text-[var(--foreground)]',
				className,
			)}
		>
			<div className="flex min-w-0 items-center gap-2">
				<ClockCounterClockwiseIcon
					size={14}
					className="shrink-0 text-[var(--muted-foreground)]"
					aria-hidden="true"
				/>
				<span className="font-medium">Draft restored</span>
				{note ? (
					<span className="text-[var(--muted-foreground)]">• {note}</span>
				) : null}
			</div>
			<Button
				type="button"
				variant="ghost"
				size="sm"
				disabled={disabled}
				onClick={onDiscard}
				className="h-7 rounded-[3px] px-2.5 text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] [@media(pointer:coarse)]:min-h-11"
			>
				Discard
			</Button>
		</div>
	);
}
