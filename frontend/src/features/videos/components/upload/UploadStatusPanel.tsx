import { Link } from 'react-router-dom';
import {
	ArrowSquareOutIcon,
	CheckCircleIcon,
	WarningCircleIcon,
} from '@/components/icons';

import { LogoLoader } from '@/components/common/LogoLoader';
import { Button } from '@/components/ui/button';
import type { Video } from '@/types/video.types';
import type { UploadStage } from '../../hooks/useVideoUpload';

interface UploadStatusPanelProps {
	stage: UploadStage;
	progress: number;
	fileSizeBytes: number;
	errorMessage: string | null;
	uploadedVideo: Video | null;
	onCancel: () => void;
	onRetry: () => void;
	onResetAndClose: () => void;
	onUploadAnother: () => void;
}

export function UploadStatusPanel({
	stage,
	progress,
	fileSizeBytes,
	errorMessage,
	uploadedVideo,
	onCancel,
	onRetry,
	onResetAndClose,
	onUploadAnother,
}: UploadStatusPanelProps) {
	if (stage === 'uploading' || stage === 'publishing') {
		const isPublishing = stage === 'publishing';
		const fileSizeLabel = `${(fileSizeBytes / (1024 * 1024)).toFixed(2)} MB`;
		return (
			<div className="space-y-3 rounded-[4px] border border-border bg-muted/40 p-4">
				<div className="flex items-center justify-between gap-2 text-sm">
					<div className="flex items-center gap-2 font-medium text-foreground">
						{isPublishing ? <CheckCircleIcon size={16} className="text-success" /> : <LogoLoader size="xs" inline />}
						<span>
							{isPublishing
								? 'Validating MP4 & queuing adaptive transcode...'
								: 'Uploading media...'}
						</span>
					</div>
					<span className="tabular-numerics text-xs font-semibold text-foreground">
						{progress}%
					</span>
				</div>
				<div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
					<span>File size</span>
					<span className="tabular-numerics">{fileSizeLabel}</span>
				</div>

				<div
					role="progressbar"
					aria-valuenow={progress}
					aria-valuemin={0}
					aria-valuemax={100}
					className="h-2 w-full overflow-hidden rounded-[3px] bg-muted"
				>
					<div
						className="h-full rounded-[3px] bg-foreground transition-all duration-200"
						style={{ width: `${progress}%` }}
					/>
				</div>
				<div className="grid grid-cols-3 gap-2 text-[11px] font-medium">
					<span className={stage === 'uploading' ? 'text-foreground' : 'text-success'}>Uploading</span>
					<span className={isPublishing ? 'text-foreground' : 'text-muted-foreground'}>Processing</span>
					<span className="text-muted-foreground">Ready</span>
				</div>

				{!isPublishing && (
					<div className="flex justify-end">
						<Button
							type="button"
							variant="ghost"
							size="sm"
							onClick={onCancel}
							className="text-muted-foreground hover:text-foreground"
						>
							Cancel Upload
						</Button>
					</div>
				)}
			</div>
		);
	}

	if (stage === 'error' && errorMessage) {
		return (
			<div
				role="alert"
				className="flex flex-col gap-3 rounded-[4px] border border-destructive/40 bg-destructive/10 p-4 text-sm sm:flex-row sm:items-center sm:justify-between"
			>
				<div className="flex items-start gap-2.5 text-destructive">
					<WarningCircleIcon size={18} className="mt-0.5 shrink-0" />
					<p className="font-medium">{errorMessage}</p>
				</div>
				<Button
					type="button"
					variant="outline"
					size="sm"
					onClick={onRetry}
					className="shrink-0 rounded-[3px] border-destructive/40 text-destructive hover:bg-destructive/10"
				>
					Retry
				</Button>
			</div>
		);
	}

	if (stage === 'success' && uploadedVideo) {
		return (
			<div className="space-y-4 rounded-[4px] border border-success/40 bg-success/10 p-5 text-center">
				<CheckCircleIcon size={40} className="mx-auto text-success" />
				<div className="space-y-1">
					<h3 className="text-base font-semibold text-foreground">
						Uploaded &amp; Ready for Instant Play
					</h3>
					<p className="text-sm text-muted-foreground">
						&ldquo;{uploadedVideo.title}&rdquo; is playable now via MP4 while
						adaptive HD versions process in the background.
					</p>
				</div>
				<div className="space-y-2 rounded-[3px] border border-success/30 bg-[var(--card)]/80 p-3 text-left">
					<div className="grid grid-cols-3 gap-2 text-[11px] font-semibold">
						<span className="text-success">Uploaded</span>
						<span className="text-foreground">Processing HD</span>
						<span className="text-success">Instant Play</span>
					</div>
					<div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
						<span className="tabular-numerics">{(fileSizeBytes / (1024 * 1024)).toFixed(2)} MB · 100%</span>
						<span>Adaptive CMAF/HLS queued</span>
					</div>
				</div>
				<div className="flex flex-wrap items-center justify-center gap-2.5">
					<Link
						to={`/watch/${uploadedVideo._id}`}
						onClick={onResetAndClose}
						className="primary-action inline-flex min-h-11 items-center justify-center gap-2 rounded-[3px] bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 sm:min-h-9"
					>
						<span>Watch Video</span>
						<ArrowSquareOutIcon size={16} />
					</Link>
					<Button
						type="button"
						variant="outline"
						onClick={onUploadAnother}
						className="min-h-11 rounded-[3px] sm:min-h-9"
					>
						Upload Another
					</Button>
				</div>
			</div>
		);
	}

	return null;
}
