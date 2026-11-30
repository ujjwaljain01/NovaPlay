import { useRef, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import {
	CameraIcon,
	CheckIcon,
	PencilSimpleIcon,
	UserPlusIcon,
	VideoCameraIcon,
	WarningCircleIcon,
} from '@/components/icons';
import { toast } from 'sonner';
import { LogoLoader } from '@/components/common/LogoLoader';
import { WarningDotBadge } from '@/components/common/WarningDotBadge';
import { CoverBannerImage } from '@/components/media/CoverBannerImage';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
	getAvatarSrc,
	isProfileMediaComplete,
	validateProfileImageFile,
} from '@/lib/media-fallback';
import { cn } from '@/lib/utils';
import { ROUTES } from '@/routes/route-paths';
import type { ChannelProfile } from '../types/channel.schemas';

interface ChannelHeaderProps {
	fullName: ChannelProfile['fullName'];
	username: ChannelProfile['username'];
	avatar: ChannelProfile['avatar'];
	coverImage?: ChannelProfile['coverImage'];
	subscribersCount: ChannelProfile['subscribersCount'];
	subscribedToCount: ChannelProfile['ChannelsSubscriberToCount'];
	isSubscribed: ChannelProfile['isSubscribed'];
	isOwnChannel?: boolean;
	isSubscribing?: boolean;
	isUploadingAvatar?: boolean;
	isUploadingCoverImage?: boolean;
	onToggleSubscribe: () => void;
	onUploadAvatar?: (file: File) => void;
	onUploadCoverImage?: (file: File) => void;
	onOpenEditAccount?: () => void;
}

export function ChannelHeader({
	fullName,
	username,
	avatar,
	coverImage,
	subscribersCount,
	subscribedToCount,
	isSubscribed,
	isOwnChannel = false,
	isSubscribing = false,
	isUploadingAvatar = false,
	isUploadingCoverImage = false,
	onToggleSubscribe,
	onUploadAvatar,
	onUploadCoverImage,
	onOpenEditAccount,
}: ChannelHeaderProps) {
	const avatarInputRef = useRef<HTMLInputElement>(null);
	const coverInputRef = useRef<HTMLInputElement>(null);

	const initials = fullName
		.split(' ')
		.map((part) => part[0])
		.join('')
		.slice(0, 2)
		.toUpperCase();

	const hasCustomAvatar = Boolean(avatar?.trim());
	const hasCustomCover = Boolean(coverImage?.trim());
	const mediaComplete = isProfileMediaComplete({ avatar, coverImage });

	const handleFileChange = (
		e: ChangeEvent<HTMLInputElement>,
		onUpload?: (file: File) => void,
	) => {
		const file = e.target.files?.[0];
		e.target.value = '';
		if (!file || !onUpload) return;

		const validationError = validateProfileImageFile(file);
		if (validationError) {
			toast.error(validationError);
			return;
		}

		onUpload(file);
	};

	return (
		<section className="surface-hover overflow-hidden rounded-[4px] border border-[var(--border)] bg-[var(--card)] transition-colors duration-200">
			{/* Cover Banner */}
			<div className="relative h-36 w-full bg-[var(--muted)] sm:h-48 lg:h-56">
				<CoverBannerImage
					src={coverImage}
					alt={`${fullName} banner`}
					className="h-full w-full object-cover"
				/>

				{isOwnChannel && onUploadCoverImage && (
					<>
						<input
							ref={coverInputRef}
							type="file"
							accept="image/jpeg,image/jpg,image/png,image/webp"
							className="hidden"
							onChange={(e) =>
								handleFileChange(e, onUploadCoverImage)
							}
						/>
						<Button
							type="button"
							size="sm"
							variant="secondary"
							disabled={isUploadingCoverImage}
							onClick={() => coverInputRef.current?.click()}
							className="absolute right-3 bottom-3 gap-2 rounded-[3px] bg-[var(--card)]/90 px-3.5 text-xs font-semibold text-[var(--foreground)] shadow-none backdrop-blur-sm hover:bg-[var(--card)]"
						>
							{isUploadingCoverImage ? (
								<LogoLoader size="xs" inline />
							) : (
								<CameraIcon size={15} />
							)}
							<span>
								{isUploadingCoverImage
									? 'Uploading...'
									: hasCustomCover
										? 'Change cover'
										: 'Upload cover'}
							</span>
							{!hasCustomCover && !isUploadingCoverImage && (
								<WarningDotBadge
									label="Cover image missing"
									className="h-2.5 w-2.5"
								/>
							)}
						</Button>
					</>
				)}
			</div>

			{/* Profile Row */}
			<div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-end sm:justify-between sm:p-6">
				<div className="flex flex-col gap-4 sm:flex-row sm:items-center">
					<div className="relative w-fit">
						<Avatar className="-mt-12 h-20 w-20 shrink-0 border-4 border-[var(--card)] ring-1 ring-[var(--border)] sm:-mt-14 sm:h-24 sm:w-24">
							<AvatarImage src={getAvatarSrc(avatar)} alt={fullName} />
							<AvatarFallback className="bg-muted/40 text-lg font-bold text-foreground">
								{initials || 'NC'}
							</AvatarFallback>
						</Avatar>

						{isOwnChannel && onUploadAvatar && (
							<>
								<input
									ref={avatarInputRef}
									type="file"
									accept="image/jpeg,image/jpg,image/png,image/webp"
									className="hidden"
									onChange={(e) =>
										handleFileChange(e, onUploadAvatar)
									}
								/>
								<button
									type="button"
									disabled={isUploadingAvatar}
									onClick={() => avatarInputRef.current?.click()}
									aria-label={
										hasCustomAvatar
											? 'Change channel avatar'
											: 'Upload channel avatar'
									}
									title={
										hasCustomAvatar
											? 'Change avatar'
											: 'Upload avatar'
									}
									className="absolute right-0 bottom-0 flex h-8 w-8 items-center justify-center rounded-[3px] border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] shadow-none transition-colors hover:bg-[var(--accent)] disabled:opacity-50"
								>
									{isUploadingAvatar ? (
										<LogoLoader size="xs" inline />
									) : (
										<CameraIcon size={15} />
									)}
									{!hasCustomAvatar && !isUploadingAvatar && (
										<WarningDotBadge
											label="Avatar missing"
											className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-[3px] ring-2 ring-[var(--card)]"
										/>
									)}
								</button>
							</>
						)}
					</div>

					<div className="min-w-0 space-y-1">
						<h1 className="page-title truncate text-[var(--foreground)] sm:text-[22px]">
							{fullName}
						</h1>
						<div className="metadata-text tabular-numerics flex flex-wrap items-center gap-x-2 gap-y-1">
							<span>@{username}</span>
							<span>•</span>
							<span>
								{subscribersCount}{' '}
								{subscribersCount === 1 ? 'subscriber' : 'subscribers'}
							</span>
							<span>•</span>
							<span>{subscribedToCount} subscribed</span>
						</div>
					</div>
				</div>

				{!isOwnChannel ? (
					<Button
						onClick={onToggleSubscribe}
						disabled={isSubscribing}
						size="sm"
						className={cn(
							'gap-1.5 rounded-[3px] px-5 text-xs font-semibold transition-colors',
							isSubscribed
								? 'border border-[var(--border)] bg-[var(--muted)] text-[var(--foreground)] hover:bg-[var(--accent)]'
								: 'primary-action bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90',
						)}
					>
						{isSubscribed ? (
							<>
								<CheckIcon size={15} />
								<span>Subscribed</span>
							</>
						) : (
							<>
								<UserPlusIcon size={15} />
								<span>Subscribe</span>
							</>
						)}
					</Button>
				) : (
					<div className="flex flex-wrap items-center gap-2">
						{onOpenEditAccount && (
							<Button
								type="button"
								size="sm"
								variant="outline"
								onClick={onOpenEditAccount}
								className="gap-1.5 rounded-[3px] border-[var(--border)] px-4 text-xs font-semibold"
							>
								<PencilSimpleIcon size={15} />
								<span>Edit Profile</span>
							</Button>
						)}
						<Link to={ROUTES.STUDIO_VIDEOS}>
							<Button
								size="sm"
								variant="outline"
								className="gap-1.5 rounded-[3px] border-[var(--border)] px-5 text-xs font-semibold"
							>
								<VideoCameraIcon size={15} />
								<span>Manage Videos</span>
							</Button>
						</Link>
					</div>
				)}
			</div>

			{isOwnChannel && !mediaComplete && (
				<div className="flex flex-col justify-between gap-3 border-t border-[var(--warning)]/35 bg-[var(--warning)]/12 px-4 py-3 text-xs text-[var(--foreground)] sm:flex-row sm:items-center sm:px-6">
					<div className="flex items-center gap-2.5">
						<WarningCircleIcon
							size={18}
							weight="fill"
							className="shrink-0 text-[var(--warning)]"
						/>
						<p className="font-medium">
							Finish setting up your channel by uploading{' '}
							{!hasCustomAvatar && !hasCustomCover
								? 'both a profile avatar and a cover image'
								: !hasCustomAvatar
									? 'a profile avatar'
									: 'a cover image'}
							.
						</p>
					</div>

					<div className="flex flex-wrap items-center gap-2">
						{!hasCustomAvatar && onUploadAvatar && (
							<Button
								type="button"
								size="sm"
								variant="outline"
								disabled={isUploadingAvatar}
								onClick={() => avatarInputRef.current?.click()}
								className="h-7 gap-1.5 rounded-[3px] border-[var(--warning)]/50 bg-[var(--card)] px-3 text-xs font-semibold hover:bg-[var(--warning)]/20"
							>
								<CameraIcon size={14} />
								<span>Upload Avatar</span>
							</Button>
						)}
						{!hasCustomCover && onUploadCoverImage && (
							<Button
								type="button"
								size="sm"
								variant="outline"
								disabled={isUploadingCoverImage}
								onClick={() => coverInputRef.current?.click()}
								className="h-7 gap-1.5 rounded-[3px] border-[var(--warning)]/50 bg-[var(--card)] px-3 text-xs font-semibold hover:bg-[var(--warning)]/20"
							>
								<CameraIcon size={14} />
								<span>Upload Cover</span>
							</Button>
						)}
					</div>
				</div>
			)}
		</section>
	);
}
