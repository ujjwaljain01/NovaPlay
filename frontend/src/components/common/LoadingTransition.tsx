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
					{loader ?? (
						<LogoLoader
							size={size}
							placement={placement}
							ariaLabel={ariaLabel}
						/>
					)}
				</motion.div>
			) : (
				<motion.div
					key="loaded"
					initial={{ opacity: 0, y: 6 }}
					animate={{ opacity: 1, y: 0 }}
					transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
					className={className}
				>
					{children}
				</motion.div>
			)}
		</AnimatePresence>
	);
}
