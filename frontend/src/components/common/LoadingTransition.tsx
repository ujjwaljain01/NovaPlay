import { useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { cn } from '@/lib/utils';
import { LogoLoader } from './LogoLoader';
import type {
	LogoLoaderPlacement,
	LogoLoaderSize,
} from './logo-loader.utils';

export interface LoadingTransitionProps {
	isLoading: boolean;
	children: ReactNode;
	loader?: ReactNode;
	size?: LogoLoaderSize;
	placement?: LogoLoaderPlacement;
	ariaLabel?: string;
	className?: string;
}

export function LoadingTransition({
	isLoading,
	children,
	loader,
	size = 'lg',
	placement = 'page',
	ariaLabel = 'Loading',
	className,
}: LoadingTransitionProps) {
	const shouldReduceMotion = useReducedMotion();
	const [hasLoadedFromSkeleton, setHasLoadedFromSkeleton] = useState(isLoading);

	if (isLoading && !hasLoadedFromSkeleton) {
		setHasLoadedFromSkeleton(true);
	}

	// Content-shaped skeletons already match the loaded layout: hand off via an
	// in-place cross-dissolve overlay (zero blank gap, zero layout shift, no y jump).
	if (loader) {
		return (
			<div className={cn('relative', className)}>
				<AnimatePresence initial={false}>
					{isLoading ? (
						<motion.div
							key="skeleton-loader"
							data-skeleton-handoff="loader"
							initial={false}
							animate={{ opacity: 1, scale: 1 }}
							exit={{
								opacity: 0,
								scale: shouldReduceMotion ? 1 : 0.996,
							}}
							transition={{
								duration: shouldReduceMotion ? 0.14 : 0.24,
								ease: [0.4, 0, 0.2, 1],
							}}
							style={{ transformOrigin: 'top center' }}
						>
							{loader}
						</motion.div>
					) : null}
				</AnimatePresence>

				{!isLoading ? (
					<motion.div
						key="skeleton-content"
						data-skeleton-handoff="content"
						initial={
							hasLoadedFromSkeleton
								? {
										opacity: 0,
										scale: shouldReduceMotion ? 1 : 0.996,
									}
								: false
						}
						animate={{ opacity: 1, scale: 1 }}
						transition={{
							duration: shouldReduceMotion ? 0.16 : 0.28,
							ease: [0.16, 1, 0.3, 1],
						}}
						style={{ transformOrigin: 'top center' }}
					>
						{children}
					</motion.div>
				) : null}
			</div>
		);
	}

	if (shouldReduceMotion) {
		return (
			<div className={className}>
				{isLoading ? (
					<LogoLoader
						size={size}
						placement={placement}
						ariaLabel={ariaLabel}
					/>
				) : (
					children
				)}
			</div>
		);
	}

	return (
		<AnimatePresence mode="wait" initial={false}>
			{isLoading ? (
				<motion.div
					key="loading"
					initial={{ opacity: 0 }}
					animate={{ opacity: 1 }}
					exit={{ opacity: 0 }}
					transition={{ duration: 0.18, ease: 'easeOut' }}
					className={className}
				>
					<LogoLoader
						size={size}
						placement={placement}
						ariaLabel={ariaLabel}
					/>
				</motion.div>
			) : (
				<motion.div
					key="loaded"
					initial={{ opacity: 0 }}
					animate={{ opacity: 1 }}
					transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
					className={className}
				>
					{children}
				</motion.div>
			)}
		</AnimatePresence>
	);
}
