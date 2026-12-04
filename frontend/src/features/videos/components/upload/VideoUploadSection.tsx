import { useEffect, useMemo } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { DraftStatusBanner } from '@/components/common/DraftStatusBanner';
import { LogoLoader } from '@/components/common/LogoLoader';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/features/auth/auth.store';
import { usePersistedDraft } from '@/hooks/usePersistedDraft';
import { useVideoUpload } from '../../hooks/useVideoUpload';
import {
	videoUploadSchema,
	type VideoUploadFormValues,
} from '../../validation/video-upload.schema';
import { UploadStatusPanel } from './UploadStatusPanel';
import { VideoMetadataForm } from './VideoMetadataForm';

interface VideoUploadSectionProps {
	onBusyChange?: (busy: boolean) => void;
}

type VideoUploadDraft = Pick<
	VideoUploadFormValues,
	'title' | 'description' | 'isPublished'
>;

export function VideoUploadSection({ onBusyChange }: VideoUploadSectionProps) {
	const shouldReduceMotion = useReducedMotion();
	const userId = useAuthStore((s) => s.user?._id);
	const initialDraft = useMemo<VideoUploadDraft>(
		() => ({
			title: '',
			description: '',
			isPublished: true,
		}),
		[],
	);

	const {
		restoredDraft,
		isRestored,
		saveDraft,
		clearDraft,
		discardDraft,
	} = usePersistedDraft<VideoUploadDraft>({
		flow: 'video-upload',
		entityId: 'new',
		userId,
		enabled: Boolean(userId),
		initialData: initialDraft,
		isEmpty: (d) =>
			!d.title.trim() && !d.description.trim() && d.isPublished === true,
	});

	const form = useForm<VideoUploadFormValues>({
		resolver: zodResolver(videoUploadSchema),
		defaultValues: {
			title: restoredDraft?.title ?? '',
			description: restoredDraft?.description ?? '',
			isPublished: restoredDraft?.isPublished ?? true,
		},
	});

	const {
		stage,
		progress,
		errorMessage,
		uploadedVideo,
		videoPreviewUrl,
		videoDuration,
		isBusy,
		setVideoPreview,
		startUpload,
		cancelUpload,
		resetUpload,
	} = useVideoUpload();
	const selectedVideoFile = useWatch({
		control: form.control,
		name: 'videoFile',
	});
	const draftTitle = useWatch({ control: form.control, name: 'title' }) ?? '';
	const draftDescription =
		useWatch({ control: form.control, name: 'description' }) ?? '';
	const draftIsPublished =
		useWatch({ control: form.control, name: 'isPublished' }) ?? true;
	const fileSizeBytes = selectedVideoFile?.size ?? 0;

	useEffect(() => {
		onBusyChange?.(isBusy);
	}, [isBusy, onBusyChange]);

	useEffect(() => {
		if (stage === 'success') {
			clearDraft();
			return;
		}
		saveDraft({
			title: draftTitle,
			description: draftDescription,
			isPublished: draftIsPublished,
		});
	}, [
		clearDraft,
		draftDescription,
		draftIsPublished,
		draftTitle,
		saveDraft,
		stage,
	]);

	const handleDiscardDraft = () => {
		discardDraft();
		form.reset({
			title: '',
			description: '',
			isPublished: true,
		});
	};

	const handleResetForm = () => {
		clearDraft();
		form.reset({
			title: '',
			description: '',
			isPublished: true,
		});
		resetUpload();
	};

	return (
		<motion.section
			whileHover={
				shouldReduceMotion
					? undefined
					: {
							backgroundColor: 'var(--video-card-hover)',
							borderColor: 'color-mix(in srgb, var(--border), var(--foreground) 18%)',
						}
			}
			transition={{ duration: shouldReduceMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
			className="surface-hover rounded-[4px] border border-border bg-card p-6 text-card-foreground shadow-none"
		>
			<div className="mb-5 space-y-1">
				<h2 className="section-title text-foreground">Upload Video</h2>
				<p className="text-sm text-muted-foreground">
					Upload a video file, pick a thumbnail, and configure visibility for
					the NovaPlay community.
				</p>
			</div>

			<div className="space-y-5">
				{stage === 'success' ? (
					<UploadStatusPanel
						stage={stage}
						progress={progress}
						fileSizeBytes={fileSizeBytes}
						errorMessage={errorMessage}
						uploadedVideo={uploadedVideo}
						onCancel={cancelUpload}
						onRetry={form.handleSubmit(startUpload)}
						onResetAndClose={handleResetForm}
						onUploadAnother={handleResetForm}
					/>
				) : (
					<>
						<DraftStatusBanner
							visible={isRestored}
							note="Select your video and thumbnail files to upload."
							onDiscard={handleDiscardDraft}
							disabled={isBusy}
						/>
						<VideoMetadataForm
							form={form}
							disabled={isBusy}
							videoPreviewUrl={videoPreviewUrl}
							videoDuration={videoDuration}
							onVideoFileChange={setVideoPreview}
							onSubmit={startUpload}
						/>

						<UploadStatusPanel
							stage={stage}
							progress={progress}
							fileSizeBytes={fileSizeBytes}
							errorMessage={errorMessage}
							uploadedVideo={uploadedVideo}
							onCancel={cancelUpload}
							onRetry={form.handleSubmit(startUpload)}
							onResetAndClose={handleResetForm}
							onUploadAnother={handleResetForm}
						/>

						<div className="flex items-center justify-end gap-3 pt-1">
							<Button
								type="button"
								variant="outline"
								onClick={() => (isBusy ? cancelUpload() : handleResetForm())}
								className="rounded-[3px]"
							>
								{isBusy ? 'Cancel Upload' : 'Reset'}
							</Button>
							<Button
								type="submit"
								form="video-upload-form"
								disabled={isBusy}
								className="primary-action gap-2 rounded-[3px] bg-primary text-primary-foreground hover:bg-primary/90"
							>
								{isBusy && <LogoLoader size="xs" inline />}
								<span>
									{stage === 'publishing'
										? 'Publishing...'
										: stage === 'uploading'
											? `Uploading (${progress}%)`
											: 'Publish Video'}
								</span>
							</Button>
						</div>
					</>
				)}
			</div>
		</motion.section>
	);
}
