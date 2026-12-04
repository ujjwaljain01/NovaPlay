import type { ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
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

	if (shouldReduceMotion) {
		return (
			<div className={className}>
				{isLoading
					? (loader ?? (
							<LogoLoader
								size={size}
								placement={placement}
								ariaLabel={ariaLabel}
							/>
						))
					: children}
			</div>
		);
	}

	// Content-shaped skeletons already match the loaded layout: swap directly
	// without `mode="wait"` blank gaps or vertical `y` shifts.
	if (loader) {
		if (isLoading) {
			return <div className={className}>{loader}</div>;
		}

		return (
			<motion.div
				key="loaded-skeleton-content"
				initial={{ opacity: 0 }}
				animate={{ opacity: 1 }}
				transition={{ duration: 0.16, ease: 'easeOut' }}
				className={className}
			>
				{children}
			</motion.div>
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
