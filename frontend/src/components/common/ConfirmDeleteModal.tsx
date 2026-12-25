import { useState, type ReactNode } from 'react';
import { TrashIcon, WarningCircleIcon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { HoldToConfirmButton } from './HoldToConfirmButton';

export interface ConfirmDeleteModalProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	title: string;
	description: ReactNode;
	itemPreview?: ReactNode;
	permanent?: boolean;
	permanentWarning?: string;
	confirmLabel?: string;
	pendingLabel?: string;
	confirmedLabel?: string;
	cancelLabel?: string;
	holdDurationMs?: number;
	isPending?: boolean;
	icon?: ReactNode;
	onConfirm: () => void;
}

interface Snapshot {
	title: string;
	description: ReactNode;
	itemPreview?: ReactNode;
	permanent: boolean;
	permanentWarning: string;
	confirmLabel: string;
	pendingLabel: string;
	confirmedLabel: string;
}

export function ConfirmDeleteModal({
	open,
	onOpenChange,
	title,
	description,
	itemPreview,
	permanent = false,
	permanentWarning = 'This action is permanent and cannot be undone.',
	confirmLabel = 'Hold to delete',
	pendingLabel = 'Deleting...',
	confirmedLabel = 'Deleted',
	cancelLabel = 'Cancel',
	holdDurationMs = 1200,
	isPending = false,
	icon,
	onConfirm,
}: ConfirmDeleteModalProps) {
	const [snapshot, setSnapshot] = useState<Snapshot>({
		title,
		description,
		itemPreview,
		permanent,
		permanentWarning,
		confirmLabel,
		pendingLabel,
		confirmedLabel,
	});

	if (
		open &&
		(snapshot.title !== title ||
			snapshot.description !== description ||
			snapshot.itemPreview !== itemPreview ||
			snapshot.permanent !== permanent ||
			snapshot.permanentWarning !== permanentWarning ||
			snapshot.confirmLabel !== confirmLabel ||
			snapshot.pendingLabel !== pendingLabel ||
			snapshot.confirmedLabel !== confirmedLabel)
	) {
		setSnapshot({
			title,
			description,
			itemPreview,
			permanent,
			permanentWarning,
			confirmLabel,
			pendingLabel,
			confirmedLabel,
		});
	}

	const display = open ? {
		title,
		description,
		itemPreview,
		permanent,
		permanentWarning,
		confirmLabel,
		pendingLabel,
		confirmedLabel,
	} : snapshot;

	const handleOpenChange = (nextOpen: boolean) => {
		if (isPending && !nextOpen) return;
		onOpenChange(nextOpen);
	};

	return (
		<Dialog open={open} onOpenChange={handleOpenChange}>
			<DialogContent
				showCloseButton={!isPending}
				className="gap-5 rounded-[4px] border border-[var(--border)] bg-[var(--card)] p-5 text-[var(--card-foreground)] sm:max-w-[28rem]"
			>
				<DialogHeader className="flex-row items-start gap-3.5 pr-8 text-left">
					<div
						aria-hidden="true"
						className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-[3px] border border-[var(--destructive)]/25 bg-[var(--destructive)]/10 text-[var(--destructive)]"
					>
						{icon ?? <TrashIcon size={18} />}
					</div>
					<div className="min-w-0 flex-1 space-y-1.5">
						<DialogTitle className="text-base font-semibold leading-snug tracking-[-0.01em] text-[var(--foreground)]">
							{display.title}
						</DialogTitle>
						<DialogDescription className="text-sm leading-relaxed text-[var(--muted-foreground)]">
							{display.description}
						</DialogDescription>
					</div>
				</DialogHeader>

				{display.itemPreview ? (
					<div className="rounded-[3px] border border-[var(--border)] bg-[var(--muted)] px-3.5 py-2.5 text-sm font-medium leading-snug text-[var(--foreground)] break-words">
						{display.itemPreview}
					</div>
				) : null}

				{display.permanent ? (
					<div
						role="note"
						className="flex items-start gap-2 rounded-[3px] border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs leading-relaxed text-[var(--foreground)]"
					>
						<WarningCircleIcon
							size={16}
							aria-hidden="true"
							className="mt-0.5 shrink-0 text-destructive"
						/>
						<span>{display.permanentWarning}</span>
					</div>
				) : null}

				<DialogFooter className="-mx-5 -mb-5 flex-col-reverse gap-2 rounded-b-[4px] border-t border-[var(--border)] bg-[var(--muted)] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-end">
					<Button
						type="button"
						variant="outline"
						onClick={() => handleOpenChange(false)}
						disabled={isPending}
						className="min-h-11 rounded-[3px] sm:min-h-9 sm:px-4"
					>
						{cancelLabel}
					</Button>
					<HoldToConfirmButton
						label={display.confirmLabel}
						pendingLabel={display.pendingLabel}
						confirmedLabel={display.confirmedLabel}
						holdDurationMs={holdDurationMs}
						isPending={isPending}
						onConfirm={onConfirm}
						className={cn('w-full sm:w-auto sm:min-w-[10.5rem]')}
					/>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
