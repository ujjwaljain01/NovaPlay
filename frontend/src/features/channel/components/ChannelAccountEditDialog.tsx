import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { FormMessage } from '@/components/form/FormMessage';
import { Button } from '@/components/ui/button';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useUpdateAccount } from '@/features/auth/mutations/useUpdateAccount';

const updateAccountSchema = z.object({
	fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.'),
	email: z.string().trim().email('Please enter a valid email address.'),
});

type UpdateAccountValues = z.infer<typeof updateAccountSchema>;

interface ChannelAccountEditDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	fullName: string;
	email: string;
}

export function ChannelAccountEditDialog({
	open,
	onOpenChange,
	fullName,
	email,
}: ChannelAccountEditDialogProps) {
	const updateMutation = useUpdateAccount();

	const {
		register,
		handleSubmit,
		reset,
		formState: { errors },
	} = useForm<UpdateAccountValues>({
		resolver: zodResolver(updateAccountSchema),
		defaultValues: {
			fullName,
			email,
		},
	});

	useEffect(() => {
		if (open) {
			reset({ fullName, email });
		}
	}, [open, fullName, email, reset]);

	const handleFormSubmit = (values: UpdateAccountValues) => {
		updateMutation.mutate(values, {
			onSuccess: () => onOpenChange(false),
		});
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="border border-[var(--border)] bg-[var(--card)] text-[var(--card-foreground)] sm:max-w-md">
				<DialogHeader>
					<DialogTitle>Edit Account Details</DialogTitle>
					<DialogDescription>
						Update your public display name and account email address.
					</DialogDescription>
				</DialogHeader>

				<form
					onSubmit={handleSubmit(handleFormSubmit)}
					className="space-y-4"
				>
					<div className="space-y-1.5">
						<Label htmlFor="channel-full-name">Full Name</Label>
						<Input
							id="channel-full-name"
							{...register('fullName')}
						/>
						<FormMessage message={errors.fullName?.message} />
					</div>

					<div className="space-y-1.5">
						<Label htmlFor="channel-email">Email</Label>
						<Input
							id="channel-email"
							type="email"
							{...register('email')}
						/>
						<FormMessage message={errors.email?.message} />
					</div>

					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => onOpenChange(false)}
							disabled={updateMutation.isPending}
							className="rounded-[3px]"
						>
							Cancel
						</Button>
						<Button
							type="submit"
							disabled={updateMutation.isPending}
							className="rounded-[3px] px-6"
						>
							{updateMutation.isPending ? 'Saving...' : 'Save changes'}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
