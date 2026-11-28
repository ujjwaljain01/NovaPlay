import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { SpinnerGapIcon } from '@phosphor-icons/react';

import { Button } from '@/components/ui/button';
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

export function VideoUploadSection({ onBusyChange }: VideoUploadSectionProps) {
	const form = useForm<VideoUploadFormValues>({
		resolver: zodResolver(videoUploadSchema),
		defaultValues: {
			title: '',
			description: '',
			isPublished: true,
		},
	});

	const {
		stage,
		progress,
		errorMessage,
		uploadedVideo,
		videoPreviewUrl,
		thumbnailPreviewUrl,
		videoDuration,
		isBusy,
		setVideoPreview,
		setThumbnailPreview,
		startUpload,
		cancelUpload,
		resetUpload,
	} = useVideoUpload();

	useEffect(() => {
		onBusyChange?.(isBusy);
	}, [isBusy, onBusyChange]);

	const handleResetForm = () => {
		form.reset({
			title: '',
			description: '',
			isPublished: true,
		});
		resetUpload();
	};

	return (
		<section className="rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-sm">
			<div className="mb-5 space-y-1">
				<h2 className="text-lg font-semibold text-foreground">Upload Video</h2>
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
						errorMessage={errorMessage}
						uploadedVideo={uploadedVideo}
						onCancel={cancelUpload}
						onRetry={form.handleSubmit(startUpload)}
						onResetAndClose={handleResetForm}
						onUploadAnother={handleResetForm}
					/>
				) : (
					<>
						<VideoMetadataForm
							form={form}
							disabled={isBusy}
							videoPreviewUrl={videoPreviewUrl}
							thumbnailPreviewUrl={thumbnailPreviewUrl}
							videoDuration={videoDuration}
							onVideoFileChange={setVideoPreview}
							onThumbnailFileChange={setThumbnailPreview}
							onSubmit={startUpload}
						/>

						<UploadStatusPanel
							stage={stage}
							progress={progress}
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
								className="rounded-xl"
							>
								{isBusy ? 'Cancel Upload' : 'Reset'}
							</Button>
							<Button
								type="submit"
								form="video-upload-form"
								disabled={isBusy}
								className="gap-2 rounded-xl"
							>
								{isBusy && (
									<SpinnerGapIcon size={18} className="animate-spin" />
								)}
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
		</section>
	);
}
