// src/components/auth/RegisterStepper.tsx

import { motion, useReducedMotion } from 'motion/react';
import { RegisterStep } from './register-steps';
import { cn } from '@/lib/utils';

interface RegisterStepperProps {
	currentStep: number;
}

// Ensure you have an array/object mapping the steps in order
const STEPS_ORDER = [
	{ id: RegisterStep.ACCOUNT, label: 'Account' },
	{ id: RegisterStep.SECURITY, label: 'Security' },
];

export function RegisterStepper({ currentStep }: RegisterStepperProps) {
	const shouldReduceMotion = useReducedMotion();
	// Find the index of the current step to calculate progress
	const currentIndex = STEPS_ORDER.findIndex(
		(step) => step.id === currentStep,
	);

	return (
		<div className="relative flex items-center justify-between w-full mb-4">
			{/* Background Track */}
			<div className="absolute left-0 top-1/2 -translate-y-1/2 w-full h-1 bg-secondary rounded-[3px]" />

			{/* Animated Progress Fill */}
			<motion.div
				className="absolute left-0 top-1/2 -translate-y-1/2 h-px bg-foreground rounded-[1px] z-0"
				initial={{ width: 0 }}
				animate={{
					width: `${(currentIndex / (STEPS_ORDER.length - 1)) * 100}%`,
				}}
				transition={{
					duration: shouldReduceMotion ? 0 : 0.35,
					ease: [0.22, 1, 0.36, 1],
				}}
			/>

			{/* Step Indicators */}
			{STEPS_ORDER.map((step, index) => {
				const isActive = index === currentIndex;
				const isCompleted = index < currentIndex;

				return (
					<div
						key={step.id}
						className="relative z-10 flex flex-col items-center gap-2"
					>
						<motion.div
							initial={false}
							animate={{
								scale: isActive && !shouldReduceMotion ? 1.12 : 1,
							}}
							transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
							style={{
								backgroundColor: isCompleted
									? 'var(--success)'
									: isActive
										? 'var(--foreground)'
										: 'var(--background)',
								borderColor: isCompleted
									? 'var(--success)'
									: isActive
										? 'var(--foreground)'
										: 'var(--border)',
								color: isCompleted
									? 'var(--primary-foreground)'
									: isActive
										? 'var(--background)'
										: 'var(--muted-foreground)',
							}}
							className={cn(
								'flex items-center justify-center w-8 h-8 rounded-[3px] border-2',
								'transition-colors duration-300',
								isActive ? 'shadow-none ' : '',
							)}
						>
							<span className="text-sm font-semibold">
								{index + 1}
							</span>
						</motion.div>
						<span
							className={cn(
								'text-xs font-medium absolute -bottom-6 w-20 text-center transition-colors duration-300',
								isActive
									? 'text-foreground'
									: 'text-muted-foreground',
							)}
						>
							{step.label}
						</span>
					</div>
				);
			})}
		</div>
	);
}
