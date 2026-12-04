import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

interface FormMessageProps {
	id?: string;
	message?: string;
	className?: string;
	children?: ReactNode;
}

export function FormMessage({
	id,
	message,
	className,
	children,
}: FormMessageProps) {
	const shouldReduceMotion = useReducedMotion();
	const content = children || message;

	return (
		<AnimatePresence initial={false}>
			{content ? (
				<motion.p
					key="form-message"
					id={id}
					role="alert"
					initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, height: 0, y: -2 }}
					animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, height: 'auto', y: 0 }}
					exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0, y: -2 }}
					transition={{
						duration: shouldReduceMotion ? 0 : 0.16,
						ease: [0.22, 1, 0.36, 1],
					}}
					className={cn(
						'overflow-hidden text-sm font-medium text-[var(--destructive)]',
						className,
					)}
				>
					{content}
				</motion.p>
			) : null}
		</AnimatePresence>
	);
}