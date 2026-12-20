import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { EyeIcon, EyeSlashIcon } from '@/components/icons';
import { DraftStatusBanner } from '@/components/common/DraftStatusBanner';
import { FormMessage } from '@/components/form/FormMessage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useAuthStore } from '@/features/auth/auth.store';
import { VideoThumbnailPicker } from '@/features/videos/components/VideoThumbnailPicker';
import type { EnrichedVideo } from '@/features/videos/types/video.schemas';
import { usePersistedDraft } from '@/hooks/usePersistedDraft';
import { getThumbnailSrc } from '@/lib/media-fallback';
import { cn } from '@/lib/utils';
import {
	studioVideoEditSchema,
	type StudioVideoEditValues,
} from '../validation/studio-video.schema';

type EditableVideo = Pick<
	EnrichedVideo,
	'_id' | 'title' | 'description' | 'thumbnailUrl' | 'isPublished'
>;

interface StudioVideoEditFormProps {
	video: EditableVideo;
	isPending?: boolean;
	onSubmit: (
		values: StudioVideoEditValues & { thumbnailFile?: File },
	) => void | Promise<unknown>;
	onCancel: () => void;
}

export function StudioVideoEditForm({
	video,
	isPending = false,
	onSubmit,
	onCancel,
}: StudioVideoEditFormProps) {
	const userId = useAuthStore((s) => s.user?._id);
	const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
	const initialDraft = useMemo<StudioVideoEditValues>(
		() => ({
			title: video.title,
			description: video.description,
			isPublished: video.isPublished,
		}),
		[video.description, video.isPublished, video.title],
	);

	const {
		restoredDraft,
		isRestored,
		saveDraft,
		clearDraft,
		discardDraft,
	} = usePersistedDraft<StudioVideoEditValues>({
		flow: 'studio-video-edit',
		entityId: video._id,
		userId,
		enabled: Boolean(video._id),
		initialData: initialDraft,
	});

	const {
		register,
		control,
		handleSubmit,
		reset,
		formState: { errors },
	} = useForm<StudioVideoEditValues>({
		resolver: zodResolver(studioVideoEditSchema),
		defaultValues: restoredDraft ?? initialDraft,
	});

	const watchedTitle = useWatch({ control, name: 'title' }) ?? '';
	const watchedDescription = useWatch({ control, name: 'description' }) ?? '';
	const watchedIsPublished = useWatch({ control, name: 'isPublished' });

	useEffect(() => {
		saveDraft({
			title: watchedTitle,
			description: watchedDescription,
			isPublished: watchedIsPublished,
		});
	}, [saveDraft, watchedDescription, watchedIsPublished, watchedTitle]);

	const handleDiscardDraft = () => {
		discardDraft();
		reset(initialDraft);
	};

	const handleCancel = () => {
		clearDraft();
		onCancel();
	};

	return (
		<form
			onSubmit={handleSubmit(async (values) => {
				try {
					await onSubmit({
						...values,
						thumbnailFile: thumbnailFile ?? undefined,
					});
					clearDraft();
				} catch {
					// Keep persisted draft when update fails
				}
			})}
			className="surface-hover space-y-5 rounded-[4px] border border-[var(--border)] bg-[var(--card)] p-6 text-[var(--foreground)]"
		>
			<DraftStatusBanner
				visible={isRestored}
				onDiscard={handleDiscardDraft}
				disabled={isPending}
			/>
			<div className="space-y-1.5">
				<Label htmlFor="studio-video-title">Title</Label>
				<Input
					id="studio-video-title"
					maxLength={120}
					disabled={isPending}
					aria-invalid={Boolean(errors.title)}
					{...register('title')}
				/>
				<FormMessage message={errors.title?.message} />
			</div>

			<div className="space-y-1.5">
				<Label htmlFor="studio-video-description">Description</Label>
				<Textarea
					id="studio-video-description"
					rows={5}
					maxLength={5000}
					disabled={isPending}
					aria-invalid={Boolean(errors.description)}
					{...register('description')}
				/>
				<FormMessage message={errors.description?.message} />
			</div>

			<VideoThumbnailPicker
				id="studio-video-thumbnail"
				label="Thumbnail"
				file={thumbnailFile}
				currentImageUrl={getThumbnailSrc(video.thumbnailUrl)}
				currentImageAlt={video.title}
				compact
				disabled={isPending}
				onFileChange={setThumbnailFile}
			/>

			<Controller
				control={control}
				name="isPublished"
				render={({ field }) => (
					<div className="space-y-1.5">
						<Label>Visibility</Label>
						<div className="flex items-center justify-between gap-4 rounded-[4px] border border-border bg-muted/20 px-3 py-2.5">
							<div className="flex min-w-0 items-center gap-2.5">
								{field.value ? (
									<EyeIcon size={16} className="shrink-0 text-muted-foreground" aria-hidden="true" />
								) : (
									<EyeSlashIcon size={16} className="shrink-0 text-muted-foreground" aria-hidden="true" />
								)}
								<div className="min-w-0">
									<p className="text-sm font-medium text-foreground">
										{field.value ? 'Public' : 'Private'}
									</p>
									<p id="studio-video-visibility-description" className="text-xs text-muted-foreground">
										{field.value ? 'Anyone can watch this video.' : 'Only you can watch this video.'}
									</p>
								</div>
							</div>
							<button
								type="button"
								role="switch"
								aria-label={`Video visibility: ${field.value ? 'Public' : 'Private'}`}
								aria-checked={field.value}
								aria-describedby="studio-video-visibility-description"
								disabled={isPending}
								onClick={() => field.onChange(!field.value)}
								className={cn(
									'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-input transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
									field.value ? 'bg-primary' : 'bg-muted',
								)}
							>
								<span
									aria-hidden="true"
									className={cn(
										'size-4 rounded-full bg-background shadow-sm transition-transform',
										field.value ? 'translate-x-[1.125rem]' : 'translate-x-1',
									)}
								/>
							</button>
						</div>
					</div>
				)}
			/>

			<div className="flex flex-wrap justify-end gap-3 border-t border-[var(--border)] pt-4">
				<Button
					type="button"
					variant="outline"
					disabled={isPending}
					onClick={handleCancel}
				>
					Cancel
				</Button>
				<Button type="submit" disabled={isPending}>
					{isPending ? 'Saving…' : 'Save changes'}
				</Button>
			</div>
		</form>
	);
}
