import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { LockKeyIcon, UserCircleIcon } from '@/components/icons';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { SaveButton } from '@/components/common/SaveButton';
import { FormMessage } from '@/components/form/FormMessage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuthStore } from '@/features/auth/auth.store';
import { useChangePassword, useUpdateAccount } from '@/features/auth/mutations';
import {
	accountDetailsSchema,
	changePasswordSchema,
	type AccountDetailsValues,
	type ChangePasswordValues,
} from '@/features/auth/validation';
import {
	SAVE_AUTO_RESET_MS,
	useSavedConfirmation,
} from '@/hooks/useSavedConfirmation';
import { LogoLoader } from '@/components/common/LogoLoader';

export default function ManageAccountPage() {
	const user = useAuthStore((state) => state.user);
	const updateAccountMutation = useUpdateAccount();
	const changePasswordMutation = useChangePassword();
	const profileSaveFeedback = useSavedConfirmation(SAVE_AUTO_RESET_MS);

	const accountForm = useForm<AccountDetailsValues>({
		resolver: zodResolver(accountDetailsSchema),
		defaultValues: {
			fullName: user?.fullName ?? '',
			email: user?.email ?? '',
		},
	});

	const passwordForm = useForm<ChangePasswordValues>({
		resolver: zodResolver(changePasswordSchema),
		defaultValues: {
			oldPassword: '',
			newPassword: '',
			confirmPassword: '',
		},
	});

	if (!user) {
		return <LogoLoader size="lg" placement="page" />;
	}

	const handleAccountSubmit = (values: AccountDetailsValues) => {
		updateAccountMutation.mutate(values, {
			onSuccess: (updatedUser) => {
				accountForm.reset({
					fullName: updatedUser.fullName,
					email: updatedUser.email,
				});
				profileSaveFeedback.triggerSaved();
			},
		});
	};

	const handlePasswordSubmit = (values: ChangePasswordValues) => {
		changePasswordMutation.mutate(
			{
				oldPassword: values.oldPassword,
				newPassword: values.newPassword,
			},
			{
				onSuccess: () => passwordForm.reset(),
			},
		);
	};

	return (
		<ErrorBoundary>
			<div className="mx-auto max-w-2xl space-y-4 px-6 py-6 xl:px-8">
				<header className="space-y-1">
					<h1 className="page-title text-foreground">Manage Account</h1>
					<p className="text-sm text-muted-foreground">
						Update your account details and password.
					</p>
				</header>

				<section className="space-y-4 rounded-[3px] border border-border bg-[var(--card)] px-4 py-4">
					<div className="flex items-center gap-2.5">
						<UserCircleIcon
							size={20}
							weight="regular"
							className="text-foreground"
						/>
						<div>
							<h2 className="text-sm font-semibold text-foreground">
								Profile details
							</h2>
							<p className="text-xs text-muted-foreground">
								These details are shown on your account and channel.
							</p>
						</div>
					</div>

					<form
						onSubmit={accountForm.handleSubmit(handleAccountSubmit)}
						className="space-y-4"
					>
						<div className="space-y-1.5">
							<Label htmlFor="manage-account-full-name">Full name</Label>
							<Input
								id="manage-account-full-name"
								{...accountForm.register('fullName')}
							/>
							<FormMessage
								message={accountForm.formState.errors.fullName?.message}
							/>
						</div>

						<div className="space-y-1.5">
							<Label htmlFor="manage-account-email">Email</Label>
							<Input
								id="manage-account-email"
								type="email"
								{...accountForm.register('email')}
							/>
							<FormMessage
								message={accountForm.formState.errors.email?.message}
							/>
						</div>

						<div className="flex justify-end">
							<SaveButton
								type="submit"
								isPending={updateAccountMutation.isPending}
								isSaved={profileSaveFeedback.isSaved}
								idleLabel="Save profile"
								className="rounded-[3px] px-5"
							/>
						</div>
					</form>
				</section>

				<section className="space-y-4 rounded-[3px] border border-border bg-[var(--card)] px-4 py-4">
					<div className="flex items-center gap-2.5">
						<LockKeyIcon
							size={20}
							weight="regular"
							className="text-foreground"
						/>
						<div>
							<h2 className="text-sm font-semibold text-foreground">
								Change password
							</h2>
							<p className="text-xs text-muted-foreground">
								Confirm your current password before choosing a new one.
							</p>
						</div>
					</div>

					<form
						onSubmit={passwordForm.handleSubmit(handlePasswordSubmit)}
						className="space-y-4"
					>
						<div className="space-y-1.5">
							<Label htmlFor="manage-account-old-password">
								Current password
							</Label>
							<PasswordInput
								id="manage-account-old-password"
								{...passwordForm.register('oldPassword')}
							/>
							<FormMessage
								message={passwordForm.formState.errors.oldPassword?.message}
							/>
						</div>

						<div className="space-y-1.5">
							<Label htmlFor="manage-account-new-password">New password</Label>
							<PasswordInput
								id="manage-account-new-password"
								{...passwordForm.register('newPassword')}
							/>
							<FormMessage
								message={passwordForm.formState.errors.newPassword?.message}
							/>
						</div>

						<div className="space-y-1.5">
							<Label htmlFor="manage-account-confirm-password">
								Confirm new password
							</Label>
							<PasswordInput
								id="manage-account-confirm-password"
								{...passwordForm.register('confirmPassword')}
							/>
							<FormMessage
								message={passwordForm.formState.errors.confirmPassword?.message}
							/>
						</div>

						<div className="flex justify-end">
							<Button
								type="submit"
								disabled={changePasswordMutation.isPending}
								className="rounded-[3px] px-5"
							>
								{changePasswordMutation.isPending
									? 'Updating...'
									: 'Update password'}
							</Button>
						</div>
					</form>
				</section>
			</div>
		</ErrorBoundary>
	);
}
