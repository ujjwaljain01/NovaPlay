// src/components/auth/RegisterForm.tsx

import { useNavigate, Link } from 'react-router-dom';
import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
	CaretRightIcon,
	CaretLeftIcon,
	PlayIcon,
	GoogleLogoIcon,
} from '@/components/icons';

import type { Variants } from 'motion/react';
import { Button } from '@/components/ui/button';
import {
	registerSchema,
	type RegisterFormValues,
} from '@/features/auth/validation';
import { useRegister } from '@/features/auth/mutations';
import { ROUTES } from '@/routes';

import { AUTH_FORM_VALIDATION_POLICY } from '../auth-form.config';
import { RegisterStepper } from './RegisterStepper';
import { useRegisterStepper } from './useRegisterStepper';
import { AccountStep, SecurityStep } from './steps';
import { RegisterStep } from './register-steps';

const PLAYFUL_TEXTS = {
	[RegisterStep.ACCOUNT]: {
		title: "Let's Get Started! 🚀",
		description:
			"Every great journey begins with a single step. We just need a few basic details to set up your account. Don't worry, you can customize your profile images anytime later.",
	},
	[RegisterStep.SECURITY]: {
		title: 'Lock It Down 🔒',
		description:
			'Create a fortress for your account. Pick a strong password to keep the digital goblins and hackers at bay.',
	},
};

// 1. Add the ': Variants' type to your stepVariants
const stepVariants: Variants = {
	initial: (direction: number) => ({
		x: direction > 0 ? '10%' : '-10%',
		opacity: 0,
	}),
	animate: {
		x: 0,
		opacity: 1,
		// TypeScript now knows this is a valid 4-number tuple
		transition: { duration: 0.4, ease: [0.32, 0.72, 0, 1] },
	},
	exit: (direction: number) => ({
		x: direction < 0 ? '10%' : '-10%',
		opacity: 0,
		transition: { duration: 0.3, ease: [0.32, 0.72, 0, 1] },
	}),
};

// 2. You can optionally type textVariants too for consistency
const textVariants: Variants = {
	initial: { opacity: 0, y: 10 },
	animate: { opacity: 1, y: 0, transition: { duration: 0.5, delay: 0.1 } },
	exit: { opacity: 0, y: -10, transition: { duration: 0.3 } },
};

export function RegisterForm() {
	const navigate = useNavigate();
	const registerMutation = useRegister();
	const stepper = useRegisterStepper();
	const shouldReduceMotion = useReducedMotion();

	const methods = useForm<RegisterFormValues>({
		resolver: zodResolver(registerSchema),
		...AUTH_FORM_VALIDATION_POLICY,
		defaultValues: {
			fullName: '',
			email: '',
			username: '',
			password: '',
			confirmPassword: '',
		},
	});

	const submit = async (values: RegisterFormValues) => {
		try {
			await registerMutation.mutateAsync(values);
			toast.success('Account created successfully. Welcome aboard! 🎉');
			navigate(ROUTES.LOGIN, { replace: true });
		} catch (error: unknown) {
			const axiosMessage =
				typeof error === 'object' &&
				error !== null &&
				'response' in error
					? (error as { response?: { data?: { message?: string } } })
							.response?.data?.message
					: undefined;
			toast.error(
				axiosMessage ?? 'Registration failed. Please try again.',
			);
		}
	};

	const handleNext = async () => {
		// Validate specific fields based on current step before advancing
		let fieldsToValidate: (keyof RegisterFormValues)[] = [];

		if (stepper.currentStep === RegisterStep.ACCOUNT) {
			fieldsToValidate = ['fullName', 'email', 'username'];
		} else if (stepper.currentStep === RegisterStep.SECURITY) {
			fieldsToValidate = ['password', 'confirmPassword'];
		}

		const isStepValid = await methods.trigger(fieldsToValidate);
		if (!isStepValid) {
			for (const field of fieldsToValidate) {
				methods.setValue(field, methods.getValues(field), {
					shouldTouch: true,
					shouldValidate: false,
				});
			}
			return;
		}
		stepper.nextStep();
	};

	const currentPlayfulText =
		PLAYFUL_TEXTS[stepper.currentStep as keyof typeof PLAYFUL_TEXTS];

	return (
		<div className="min-h-screen w-full flex items-center justify-center bg-background p-4 sm:p-8 selection:bg-foreground/20 selection:text-foreground overflow-hidden">
			<div className="w-full max-w-[1000px] grid md:grid-cols-2 bg-card text-card-foreground rounded-[4px] shadow-none overflow-hidden border border-border animate-in fade-in zoom-in-95 duration-700 ease-out">
				{/* Left Column - Dynamic Branding */}
				<div className="relative hidden md:flex flex-col justify-between p-12 bg-secondary/30 border-r border-border overflow-hidden">
					<div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-muted/40 via-transparent to-transparent pointer-events-none" />
					<div className="absolute -left-1/4 -bottom-1/4 w-[500px] h-[500px] bg-muted/40 rounded-[3px] blur-[80px] pointer-events-none" />

					<div className="relative z-10 flex items-center gap-3">
						<div className="flex items-center justify-center w-12 h-12 rounded-[3px] bg-accent text-foreground">
							<PlayIcon className="w-6 h-6 ml-1" weight="fill" />
						</div>
						<span className="text-2xl font-bold tracking-tight">
							NovaPlay
						</span>
					</div>

					<div className="relative z-10 mt-auto min-h-[160px]">
						<AnimatePresence mode="wait">
							<motion.div
								key={stepper.currentStep}
								variants={shouldReduceMotion ? undefined : textVariants}
								initial={shouldReduceMotion ? false : 'initial'}
								animate="animate"
								exit={shouldReduceMotion ? undefined : 'exit'}
								className="space-y-4"
							>
								<h2 className="text-3xl font-extrabold tracking-tight">
									{currentPlayfulText.title}
								</h2>
								<p className="text-muted-foreground text-lg leading-relaxed max-w-sm">
									{currentPlayfulText.description}
								</p>
							</motion.div>
						</AnimatePresence>
					</div>
				</div>

				{/* Right Column - Multi-step Form */}
				<div className="p-8 sm:p-12 sm:pb-8 flex flex-col bg-card relative min-h-[500px]">
					<div className="mb-8">
						<RegisterStepper currentStep={stepper.currentStep} />
					</div>

					<FormProvider {...methods}>
						<form
							onSubmit={methods.handleSubmit(submit)}
							className="flex-1 flex flex-col"
						>
							<div className="flex-1 min-h-[260px]">
								<AnimatePresence
									custom={stepper.direction}
									mode="wait"
								>
									<motion.div
										key={stepper.currentStep}
										custom={stepper.direction}
										variants={shouldReduceMotion ? undefined : stepVariants}
										initial={shouldReduceMotion ? false : 'initial'}
										animate="animate"
										exit={shouldReduceMotion ? undefined : 'exit'}
										className="w-full"
									>
										{stepper.currentStep ===
											RegisterStep.ACCOUNT && (
											<AccountStep />
										)}
										{stepper.currentStep ===
											RegisterStep.SECURITY && (
											<SecurityStep />
										)}
									</motion.div>
								</AnimatePresence>
							</div>

							{/* Navigation Buttons */}
							<div className="mt-8 flex items-center justify-between gap-3 border-t border-border pt-6">
								<Button
									type="button"
									variant="ghost"
									onClick={stepper.prevStep}
									disabled={
										stepper.isFirstStep ||
										registerMutation.isPending
									}
									className="min-h-11 gap-2 px-4 sm:min-h-10"
								>
									<CaretLeftIcon weight="regular" /> Back
								</Button>

								{stepper.isLastStep ? (
									<Button
										type="submit"
										disabled={registerMutation.isPending}
										aria-busy={registerMutation.isPending}
										className="min-h-11 min-w-[132px] shadow-none sm:min-h-10"
									>
										{registerMutation.isPending
											? 'Creating...'
											: 'Create Account'}
									</Button>
								) : (
									<Button
										type="button"
										onClick={handleNext}
										className="min-h-11 min-w-[120px] gap-2 shadow-none sm:min-h-10"
									>
										Next <CaretRightIcon weight="regular" />
									</Button>
								)}
							</div>
						</form>
					</FormProvider>
					{/* Footer Links */}
					<div className="text-center animate-in fade-in slide-in-from-bottom-4 duration-500 delay-300 pt-6">
						<p className="text-sm text-muted-foreground">
							Already have an account?{' '}
							<Link
								to={ROUTES.LOGIN ?? '/login'}
								className="font-semibold text-foreground hover:text-foreground transition-colors hover:underline underline-offset-4"
							>
								LogIn now
							</Link>
						</p>
						<div className="mt-4">
							<Button
								variant="outline"
								className="w-full h-11 text-base font-semibold shadow-none transition-transform duration-200 active:scale-[0.98]"
								onClick={() =>
									(window.location.href = `${import.meta.env.VITE_API_BASE_URL}/auth/google`)
								}
							>
								<GoogleLogoIcon className="mr-2 h-5 w-5" />
								Sign up with Google
							</Button>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
