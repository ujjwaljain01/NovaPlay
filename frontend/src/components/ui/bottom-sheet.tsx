import { useRef, useState, type ReactNode } from 'react';
import { useReducedMotion } from 'motion/react';
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetTitle,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

const DISMISS_DRAG_THRESHOLD_PX = 72;

export interface BottomSheetProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	title: string;
	description?: string;
	hideTitleVisually?: boolean;
	header?: ReactNode;
	children: ReactNode;
	className?: string;
}

/**
 * Responsive mobile bottom sheet built on Base UI Dialog (`Sheet`), providing
 * drag-handle swipe dismissal, backdrop tap dismissal, Escape-key handling,
 * focus management, and safe-area bottom padding.
 */
export function BottomSheet({
	open,
	onOpenChange,
	title,
	description,
	hideTitleVisually = false,
	header,
	children,
	className,
}: BottomSheetProps) {
	const reduceMotion = useReducedMotion();
	const [dragOffset, setDragOffset] = useState(0);
	const [isDragging, setIsDragging] = useState(false);
	const dragStartYRef = useRef<number | null>(null);
	const activePointerIdRef = useRef<number | null>(null);

	const resetDrag = () => {
		dragStartYRef.current = null;
		activePointerIdRef.current = null;
		setIsDragging(false);
		setDragOffset(0);
	};

	const handleOpenChange = (nextOpen: boolean) => {
		if (!nextOpen) {
			resetDrag();
		}
		onOpenChange(nextOpen);
	};

	const handleDragStart = (event: React.PointerEvent<HTMLDivElement>) => {
		if (event.button !== 0 && event.pointerType === 'mouse') return;
		dragStartYRef.current = event.clientY;
		activePointerIdRef.current = event.pointerId;
		setIsDragging(true);
		event.currentTarget.setPointerCapture(event.pointerId);
	};

	const handleDragMove = (event: React.PointerEvent<HTMLDivElement>) => {
		if (
			dragStartYRef.current === null ||
			activePointerIdRef.current !== event.pointerId
		) {
			return;
		}
		const deltaY = Math.max(0, event.clientY - dragStartYRef.current);
		setDragOffset(deltaY);
	};

	const handleDragEnd = (event: React.PointerEvent<HTMLDivElement>) => {
		if (
			dragStartYRef.current === null ||
			activePointerIdRef.current !== event.pointerId
		) {
			return;
		}
		const deltaY = Math.max(0, event.clientY - dragStartYRef.current);
		if (event.currentTarget.hasPointerCapture(event.pointerId)) {
			event.currentTarget.releasePointerCapture(event.pointerId);
		}
		resetDrag();
		if (deltaY >= DISMISS_DRAG_THRESHOLD_PX) {
			onOpenChange(false);
		}
	};

	return (
		<Sheet open={open} onOpenChange={handleOpenChange}>
			<SheetContent
				side="bottom"
				showCloseButton={false}
				style={
					dragOffset > 0
						? {
								transform: `translateY(${dragOffset}px)`,
								transition: isDragging || reduceMotion ? 'none' : undefined,
							}
						: undefined
				}
				className={cn(
					'gap-0 rounded-t-[12px] border-x border-t border-[var(--border)] bg-[var(--popover)] p-0 text-[var(--popover-foreground)] pb-[max(0.75rem,env(safe-area-inset-bottom))]',
					className,
				)}
			>
				<div
					data-slot="bottom-sheet-drag-handle"
					onPointerDown={handleDragStart}
					onPointerMove={handleDragMove}
					onPointerUp={handleDragEnd}
					onPointerCancel={resetDrag}
					className="flex w-full touch-none select-none flex-col items-center pt-2.5 pb-1.5 cursor-grab active:cursor-grabbing"
				>
					<span
						aria-hidden="true"
						className="h-1 w-9 rounded-full bg-[var(--muted-foreground)]/35"
					/>
				</div>

				{header ? (
					<div className="border-b border-[var(--border)]/70 px-4 pb-3 pt-1">
						<SheetTitle className="sr-only">{title}</SheetTitle>
						{description ? (
							<SheetDescription className="sr-only">
								{description}
							</SheetDescription>
						) : null}
						{header}
					</div>
				) : (
					<div
						className={cn(
							hideTitleVisually
								? 'sr-only'
								: 'border-b border-[var(--border)]/70 px-4 pb-3 pt-1',
						)}
					>
						<SheetTitle className="truncate text-sm font-semibold text-[var(--foreground)]">
							{title}
						</SheetTitle>
						{description ? (
							<SheetDescription className="mt-0.5 text-xs text-[var(--muted-foreground)]">
								{description}
							</SheetDescription>
						) : null}
					</div>
				)}

				<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
					{children}
				</div>
			</SheetContent>
		</Sheet>
	);
}

export interface BottomSheetItemProps
	extends React.ButtonHTMLAttributes<HTMLButtonElement> {
	variant?: 'default' | 'destructive';
	active?: boolean;
}

export function BottomSheetItem({
	className,
	variant = 'default',
	active = false,
	type = 'button',
	children,
	...props
}: BottomSheetItemProps) {
	return (
		<button
			type={type}
			className={cn(
				'flex min-h-12 w-full items-center gap-3 rounded-[3px] px-3 py-2.5 text-left text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--ring)] disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none',
				variant === 'destructive'
					? 'text-[var(--destructive)] hover:bg-[var(--destructive)]/10 active:bg-[var(--destructive)]/15'
					: active
						? 'bg-[var(--accent)] font-semibold text-[var(--foreground)]'
						: 'text-[var(--popover-foreground)] hover:bg-[var(--muted)] active:bg-[var(--accent)]',
				className,
			)}
			{...props}
		>
			{children}
		</button>
	);
}

export function BottomSheetSeparator({ className }: { className?: string }) {
	return (
		<div
			role="separator"
			className={cn('my-1.5 h-px bg-[var(--border)]/70', className)}
		/>
	);
}
