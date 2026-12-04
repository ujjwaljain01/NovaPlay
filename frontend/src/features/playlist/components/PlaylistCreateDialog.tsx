import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { FormMessage } from '@/components/form/FormMessage';
import { PlaylistVisibilitySelector } from './PlaylistVisibilitySelector';
import {
	playlistCreateFormSchema,
	type PlaylistCreateFormValues,
} from '../validation/playlist.schema';

interface PlaylistCreateDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	isPending?: boolean;
	onSubmit: (values: PlaylistCreateFormValues) => void;
}

export function PlaylistCreateDialog({
	open,
	onOpenChange,
	isPending = false,
	onSubmit,
}: PlaylistCreateDialogProps) {
	const {
		register,
		control,
		setValue,
		handleSubmit,
		reset,
		formState: { errors },
	} = useForm<PlaylistCreateFormValues>({
		resolver: zodResolver(playlistCreateFormSchema),
		defaultValues: { name: '', description: '', visibility: 'private' },
	});

	const selectedVisibility = useWatch({
		control,
		name: 'visibility',
		defaultValue: 'private',
	});

	const handleFormSubmit = (values: PlaylistCreateFormValues) => {
		onSubmit(values);
		reset({ name: '', description: '', visibility: 'private' });
	};

	const handleDialogChange = (nextOpen: boolean) => {
		if (!nextOpen) {
			reset({ name: '', description: '', visibility: 'private' });
		}
		onOpenChange(nextOpen);
	};

	return (
		<Dialog open={open} onOpenChange={handleDialogChange}>
			<DialogContent className="border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] sm:max-w-md">
				<DialogHeader>
					<DialogTitle>Create playlist</DialogTitle>
					<DialogDescription>
						Organize videos into a custom collection.
					</DialogDescription>
				</DialogHeader>

				<form
					onSubmit={handleSubmit(handleFormSubmit)}
					className="space-y-4"
				>
					<div className="space-y-1.5">
						<Label htmlFor="playlist-create-name">Name</Label>
						<Input
							id="playlist-create-name"
							placeholder="My favorite tutorials"
							{...register('name')}
						/>
						<FormMessage message={errors.name?.message} />
					</div>

					<div className="space-y-1.5">
						<Label htmlFor="playlist-create-description">Description</Label>
						<Textarea
							id="playlist-create-description"
							placeholder="What is this playlist about?"
							rows={3}
							{...register('description')}
						/>
						<FormMessage message={errors.description?.message} />
					</div>

					<PlaylistVisibilitySelector
						idPrefix="playlist-create-visibility"
						value={selectedVisibility}
						disabled={isPending}
						error={errors.visibility?.message}
						onChange={(nextVisibility) =>
							setValue('visibility', nextVisibility, {
								shouldDirty: true,
								shouldValidate: true,
							})
						}
					/>

					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => handleDialogChange(false)}
							disabled={isPending}
						>
							Cancel
						</Button>
						<Button type="submit" disabled={isPending}>
							{isPending ? 'Creating...' : 'Create'}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
