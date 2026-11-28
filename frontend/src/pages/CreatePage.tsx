import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import {
	CreateModeSwitcher,
	type CreateMode,
} from '@/features/create/components/CreateModeSwitcher';
import { TweetCreateSection } from '@/features/tweets/components/TweetCreateSection';
import { VideoUploadSection } from '@/features/videos/components/upload';
import { ROUTES } from '@/routes/route-paths';

interface CreatePageProps {
	mode?: CreateMode;
}

export default function CreatePage({ mode = 'video' }: CreatePageProps) {
	const navigate = useNavigate();
	const [isVideoUploadBusy, setIsVideoUploadBusy] = useState(false);

	const handleSelectMode = (nextMode: CreateMode) => {
		if (isVideoUploadBusy || nextMode === mode) {
			return;
		}
		navigate(
			nextMode === 'tweet' ? ROUTES.CREATE_TWEET : ROUTES.CREATE_VIDEO,
		);
	};

	return (
		<ErrorBoundary>
			<div className="mx-auto max-w-4xl space-y-6 px-4 py-6 lg:px-6">
				<header className="space-y-1">
					<h1 className="text-2xl font-bold tracking-tight text-foreground">
						Create Content
					</h1>
					<p className="text-sm text-muted-foreground">
						Choose whether to upload a new video or publish a tweet for your
						community.
					</p>
				</header>

				<CreateModeSwitcher
					activeMode={mode}
					disabled={mode === 'video' && isVideoUploadBusy}
					onSelectMode={handleSelectMode}
				/>

				{mode === 'video' ? (
					<VideoUploadSection onBusyChange={setIsVideoUploadBusy} />
				) : (
					<TweetCreateSection />
				)}
			</div>
		</ErrorBoundary>
	);
}
