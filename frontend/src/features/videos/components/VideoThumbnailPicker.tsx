import { useEffect, useRef, useState } from 'react';
import type { DragEvent, KeyboardEvent, ChangeEvent } from 'react';
import { ImageIcon, UploadSimpleIcon, XIcon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import {
	ACCEPTED_THUMBNAIL_MIME_TYPES,
	MAX_THUMBNAIL_SIZE_BYTES,
	thumbnailFileSchema,
} from '../validation/video-upload.schema';

interface VideoThumbnailPickerProps {
	id: string;
	label: string;
	file: File | null;
	currentImageUrl?: string | null;
	currentImageAlt?: string;
	error?: string;
	disabled?: boolean;
	required?: boolean;
	compact?: boolean;
	onFileChange: (file: File | null) => void;
}

const formatFileSize = (bytes: number) =>
	`${(bytes / (1024 * 1024)).toFixed(2)} MB`;

export function VideoThumbnailPicker({
	id,
	label,
	file,
	currentImageUrl,
	currentImageAlt = 'Current video thumbnail',
	error,
	disabled = false,
	required = false,
	compact = false,
	onFileChange,
}: VideoThumbnailPickerProps) {
	const inputRef = useRef<HTMLInputElement>(null);
	const [filePreview, setFilePreview] = useState<{
		file: File;
		url: string;
	} | null>(null);
	const [selectionError, setSelectionError] = useState<string | null>(null);
	const [isDragging, setIsDragging] = useState(false);

	useEffect(() => {
		let isCurrent = true;

		if (!file) {
			queueMicrotask(() => {
				if (isCurrent) setFilePreview(null);
			});
			return () => {
				isCurrent = false;
			};
		}

		const objectUrl = URL.createObjectURL(file);
		queueMicrotask(() => {
			if (isCurrent) setFilePreview({ file, url: objectUrl });
		});
		return () => {
			isCurrent = false;
			URL.revokeObjectURL(objectUrl);
		};
	}, [file]);

	const openFilePicker = () => {
		if (!disabled) inputRef.current?.click();
	};

	const handlePickedFile = (picked: File | undefined) => {
		if (!picked || disabled) return;

		const result = thumbnailFileSchema.safeParse(picked);
		if (!result.success) {
			setSelectionError(result.error.issues[0]?.message ?? 'Choose a valid thumbnail image.');
			return;
		}

		setSelectionError(null);
		onFileChange(picked);
	};

	const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
		handlePickedFile(event.currentTarget.files?.[0]);
		event.currentTarget.value = '';
	};

	const handleRemove = () => {
		if (disabled) return;
		setSelectionError(null);
		onFileChange(null);
		if (inputRef.current) inputRef.current.value = '';
	};

	const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
		event.preventDefault();
		if (!disabled) setIsDragging(true);
	};

	const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
		event.preventDefault();
		setIsDragging(false);
	};

	const handleDrop = (event: DragEvent<HTMLDivElement>) => {
		event.preventDefault();
		event.stopPropagation();
		setIsDragging(false);
		handlePickedFile(event.dataTransfer.files?.[0]);
	};

	const handleEmptyKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			openFilePicker();
		}
	};

	const previewUrl =
		(file && filePreview?.file === file ? filePreview.url : null) ??
		currentImageUrl ??
		null;
	const visibleError = selectionError ?? error;

	return (
		<div className="space-y-1.5">
			<Label htmlFor={id}>
				{label}
				{required ? <span className="ml-1 text-destructive">(required)</span> : null}
			</Label>
			<input
				id={id}
				ref={inputRef}
				type="file"
				accept={ACCEPTED_THUMBNAIL_MIME_TYPES.join(',')}
				disabled={disabled}
				aria-required={required}
				aria-invalid={Boolean(visibleError)}
				aria-describedby={visibleError ? `${id}-error` : undefined}
				className="sr-only"
				tabIndex={-1}
				onChange={handleInputChange}
			/>

			{previewUrl ? (
				<div
					className={cn(
						'overflow-hidden rounded-[4px] border border-border bg-muted/30',
						compact && 'flex flex-wrap items-center gap-3 p-2',
						isDragging && 'border-primary',
					)}
					onDragOver={handleDragOver}
					onDragLeave={handleDragLeave}
					onDrop={handleDrop}
				>
					<img
						src={previewUrl}
						alt={file ? `Preview of ${file.name}` : currentImageAlt}
						className={cn(
							'aspect-video object-cover',
							compact ? 'w-24 shrink-0 rounded-[3px]' : 'w-full',
						)}
					/>
					<div className={cn(
						'flex flex-wrap items-center justify-between gap-2 border-t border-border p-3',
						compact && 'min-w-0 flex-1 justify-start border-0 p-0',
					)}>
						<div className={cn('min-w-0 text-xs text-muted-foreground', compact && 'flex-1 basis-28')}>
							{file ? (
								<>
									<p className="truncate font-medium text-foreground">{file.name}</p>
									<p>{formatFileSize(file.size)}</p>
								</>
							) : (
								<p>Current thumbnail</p>
							)}
						</div>
						<div className="flex flex-wrap items-center gap-1.5">
							<Button
								type="button"
								variant="outline"
								size="sm"
								disabled={disabled}
								onClick={openFilePicker}
								className="gap-1.5"
							>
								<UploadSimpleIcon size={14} />
								<span>Replace</span>
							</Button>
							{file ? (
								<Button
									type="button"
									variant="ghost"
									size="sm"
									disabled={disabled}
									onClick={handleRemove}
									className="gap-1.5"
								>
									<XIcon size={14} />
									<span>Remove</span>
								</Button>
							) : null}
						</div>
					</div>
				</div>
			) : (
				<div
					className={cn(compact && 'rounded-[4px] border border-dashed border-border bg-muted/20 p-2')}
					onDragOver={handleDragOver}
					onDragLeave={handleDragLeave}
					onDrop={handleDrop}
				>
					{compact ? (
						<div className="flex flex-wrap items-center gap-3">
							<div className="flex aspect-video w-24 shrink-0 items-center justify-center rounded-[3px] border border-border bg-background text-muted-foreground">
								<ImageIcon size={20} />
							</div>
							<div className="min-w-0 flex-1 basis-28">
								<p className="text-sm font-medium text-foreground">No thumbnail selected</p>
								<p className="mt-0.5 text-xs text-muted-foreground">
									JPG, PNG, or WebP · max {MAX_THUMBNAIL_SIZE_BYTES / (1024 * 1024)} MB
								</p>
							</div>
							<Button type="button" variant="outline" size="sm" disabled={disabled} onClick={openFilePicker} className="gap-1.5">
								<UploadSimpleIcon size={14} />
								<span>Choose image</span>
							</Button>
						</div>
					) : <button
						type="button"
						disabled={disabled}
						onClick={openFilePicker}
						onKeyDown={handleEmptyKeyDown}
						className={cn(
							'upload-dropzone flex min-h-[180px] w-full flex-col items-center justify-center rounded-[4px] border border-dashed border-border p-5 text-center transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
							isDragging && 'bg-muted/40',
							disabled && 'pointer-events-none opacity-60',
						)}
					>
						<div className="mb-2 rounded-[3px] border border-border bg-background p-3 text-muted-foreground">
							<ImageIcon size={20} />
						</div>
						<p className="text-sm font-medium text-foreground">Choose a thumbnail</p>
						<p className="mt-1 text-xs text-muted-foreground">
							JPG, PNG, or WebP · max {MAX_THUMBNAIL_SIZE_BYTES / (1024 * 1024)} MB
						</p>
					</button>}
				</div>
			)}

			{visibleError ? (
				<p id={`${id}-error`} role="alert" className="text-xs text-destructive">
					{visibleError}
				</p>
			) : null}
		</div>
	);
}
