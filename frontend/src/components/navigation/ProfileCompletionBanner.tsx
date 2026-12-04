import { Link } from 'react-router-dom';
import { WarningCircleIcon, XIcon } from '@/components/icons';
import { Button } from '@/components/ui/button';

interface ProfileCompletionBannerProps {
	username: string;
	hasAvatar: boolean;
	hasCoverImage: boolean;
	onDismiss: () => void;
}

export function ProfileCompletionBanner({
	username,
	hasAvatar,
	hasCoverImage,
	onDismiss,
}: ProfileCompletionBannerProps) {
	const missingParts = [
		!hasAvatar ? 'profile avatar' : null,
		!hasCoverImage ? 'cover image' : null,
	].filter(Boolean);

	const missingLabel =
		missingParts.length === 2
			? 'profile avatar and cover image'
			: (missingParts[0] ?? 'profile media');

	return (
		<div
			role="status"
			className="flex w-full items-center justify-between gap-3 border-b border-[var(--warning)]/35 bg-[var(--warning)]/12 px-4 py-2.5 text-sm text-[var(--foreground)] lg:px-6"
		>
			<div className="flex min-w-0 items-center gap-2.5">
				<WarningCircleIcon
					size={18}
					weight="fill"
					className="shrink-0 text-[var(--warning)]"
				/>
				<p className="truncate text-xs font-medium sm:text-sm">
					Complete your channel setup by uploading your {missingLabel}.
				</p>
			</div>

			<div className="flex shrink-0 items-center gap-2">
				<Link to={`/channel/${username}`}>
					<Button
						type="button"
						size="sm"
						variant="outline"
						className="relative h-8 rounded-[3px] border-[var(--warning)]/50 bg-[var(--card)] px-3 text-xs font-semibold text-[var(--foreground)] before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-[''] hover:bg-[var(--warning)]/20 sm:h-7 sm:before:hidden"
					>
						Upload now
					</Button>
				</Link>
				<button
					type="button"
					onClick={onDismiss}
					aria-label="Dismiss profile completion banner"
					className="relative inline-flex h-8 w-8 items-center justify-center rounded-[3px] text-[var(--muted-foreground)] transition-colors before:absolute before:-inset-2 before:content-[''] hover:bg-[var(--warning)]/20 hover:text-[var(--foreground)] sm:h-7 sm:w-7 sm:before:hidden"
				>
					<XIcon size={14} weight="regular" />
				</button>
			</div>
		</div>
	);
}
