import type { ReactNode } from 'react';
import { CaretDownIcon } from '@phosphor-icons/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { useCollapsibleSidebarSection } from './useCollapsibleSidebarSection';

interface CollapsibleSidebarSectionProps {
	id: string;
	title: string;
	enableHoverExpand?: boolean;
	showSeparator?: boolean;
	children: ReactNode;
}

export function CollapsibleSidebarSection({
	id,
	title,
	enableHoverExpand = false,
	showSeparator = true,
	children,
}: CollapsibleSidebarSectionProps) {
	const reduceMotion = useReducedMotion();
	const {
		isOpen,
		handleHeaderPointerEnter,
		handleSectionMouseLeave,
		handleToggleClick,
	} = useCollapsibleSidebarSection(enableHoverExpand);

	return (
		<section className="py-2" onMouseLeave={handleSectionMouseLeave}>
			<div className="mb-1 px-2.5">
				<button
					type="button"
					aria-expanded={isOpen}
					aria-controls={id}
					onPointerEnter={handleHeaderPointerEnter}
					onClick={handleToggleClick}
					className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
				>
					<span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
						{title}
					</span>
					<CaretDownIcon
						size={14}
						className={cn(
							'text-muted-foreground transition-transform duration-150',
							!isOpen && '-rotate-90',
						)}
					/>
				</button>
			</div>

			<AnimatePresence initial={false}>
				{isOpen && (
					<motion.div
						id={id}
						initial={reduceMotion ? false : { height: 0, opacity: 0 }}
						animate={{ height: 'auto', opacity: 1 }}
						exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
						transition={
							reduceMotion
								? { duration: 0 }
								: { duration: 0.18, ease: [0.22, 1, 0.36, 1] }
						}
						className="overflow-hidden"
					>
						{children}
					</motion.div>
				)}
			</AnimatePresence>

			{showSeparator && (
				<div className="mt-3 px-3">
					<Separator />
				</div>
			)}
		</section>
	);
}
