import { ArrowLeftIcon, VideoCameraIcon, WarningCircleIcon } from '@/components/icons';
import { EmptyState } from '@/components/common/EmptyState';
import { LogoLoader } from '@/components/common/LogoLoader';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/features/auth/auth.store';
import { StudioVideoEditForm } from '@/features/studio/components/StudioVideoEditForm';
import { useUpdateStudioVideo } from '@/features/studio/hooks/useUpdateStudioVideo';
import { useVideo } from '@/features/videos/hooks/useVideo';
import { useSavedConfirmation } from '@/hooks/useSavedConfirmation';
import { ROUTES } from '@/routes/route-paths';
import { useNavigate, useParams } from 'react-router-dom';

const getHttpStatus = (error: unknown): number | undefined => {
	if (!error || typeof error !== 'object' || !('response' in error)) {
		return undefined;
	}

	const response = error.response;
	if (!response || typeof response !== 'object' || !('status' in response)) {
		return undefined;
	}

	return typeof response.status === 'number' ? response.status : undefined;
};

export default function StudioVideoEditPage() {
	const { videoId } = useParams<{ videoId: string }>();
	const navigate = useNavigate();
	const userId = useAuthStore((state) => state.user?._id ?? '');
	const { data: video, error, isError, isPending } = useVideo(videoId ?? '');
	const updateVideoMutation = useUpdateStudioVideo();
	const saveFeedback = useSavedConfirmation();

	const returnToStudio = () => navigate(ROUTES.STUDIO, { replace: true });

	if (isPending) {
		return (
			<div className="mx-auto max-w-[1440px] px-6 py-12 xl:px-8">
				<LogoLoader size="lg" placement="page" ariaLabel="Loading video editor" />
			</div>
		);
	}

	if (isError || !video) {
		const isNotFound = getHttpStatus(error) === 404 || (!isError && !video);
		return (
			<div className="mx-auto max-w-[1440px] space-y-6 px-6 py-6 xl:px-8">
				<EmptyState
					icon={<VideoCameraIcon size={24} />}
					title={isNotFound ? 'Video not found' : 'Could not load this video'}
					description={
						isNotFound
							? 'This video may have been removed or is no longer available.'
							: 'Try again from your Studio video list.'
					}
					action={
						<Button type="button" variant="outline" onClick={returnToStudio}>
							<ArrowLeftIcon size={16} />
							<span>Back to videos</span>
						</Button>
					}
				/>
			</div>
		);
	}

	if (!userId || video.owner._id !== userId) {
		return (
			<div className="mx-auto max-w-[1440px] space-y-6 px-6 py-6 xl:px-8">
				<EmptyState
					icon={<WarningCircleIcon size={24} />}
					title="You can't edit this video"
					description="Only the video owner can change its details."
					action={
						<Button type="button" variant="outline" onClick={returnToStudio}>
							<ArrowLeftIcon size={16} />
							<span>Back to videos</span>
						</Button>
					}
				/>
			</div>
		);
	}

	return (
		<div className="mx-auto max-w-[1440px] space-y-6 px-6 py-6 xl:px-8">
			<header className="flex flex-wrap items-start justify-between gap-4">
				<div className="space-y-1">
					<h1 className="text-[21px] font-semibold tracking-[-0.02em] leading-snug text-[var(--foreground)]">
						Edit Video
					</h1>
					<p className="max-w-2xl truncate text-sm text-[var(--muted-foreground)]">
						{video.title}
					</p>
				</div>
			</header>

			<StudioVideoEditForm
				key={video._id}
				video={video}
				isPending={updateVideoMutation.isPending}
				isSaved={saveFeedback.isSaved}
				onCancel={returnToStudio}
				onSubmit={async (values) => {
					await updateVideoMutation.mutateAsync({
						videoId: video._id,
						...values,
					});
					saveFeedback.triggerSaved(returnToStudio);
				}}
			/>
		</div>
	);
}
