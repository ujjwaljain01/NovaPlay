import { FeatherIcon, VideoCameraIcon } from '@phosphor-icons/react';

import { cn } from '@/lib/utils';

export type CreateMode = 'video' | 'tweet';

interface CreateModeOption {
	id: CreateMode;
	label: string;
	description: string;
	icon: typeof VideoCameraIcon;
}

const CREATE_MODE_OPTIONS: CreateModeOption[] = [
	{
		id: 'video',
		label: 'Upload Video',
		description: 'Publish a video with thumbnail & visibility settings',
		icon: VideoCameraIcon,
	},
	{
		id: 'tweet',
		label: 'Create Tweet',
		description: 'Share a short update or #hashtag post',
		icon: FeatherIcon,
	},
];

interface CreateModeSwitcherProps {
	activeMode: CreateMode;
	disabled?: boolean;
	onSelectMode: (mode: CreateMode) => void;
}

export function CreateModeSwitcher({
	activeMode,
	disabled = false,
	onSelectMode,
}: CreateModeSwitcherProps) {
	return (
		<div
			role="tablist"
			aria-label="Creation type"
			className="grid gap-3 sm:grid-cols-2"
		>
			{CREATE_MODE_OPTIONS.map((option) => {
				const Icon = option.icon;
				const isActive = activeMode === option.id;

				return (
					<button
						key={option.id}
						type="button"
						role="tab"
						aria-selected={isActive}
						disabled={disabled}
						onClick={() => onSelectMode(option.id)}
						className={cn(
							'flex items-center gap-3.5 rounded-2xl border p-4 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
							isActive
								? 'border-primary bg-primary/10 text-foreground shadow-sm'
								: 'border-border bg-card text-muted-foreground hover:border-primary/50 hover:bg-muted/40 hover:text-foreground',
							disabled && 'cursor-not-allowed opacity-60',
						)}
					>
						<div
							className={cn(
								'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors',
								isActive
									? 'bg-primary text-primary-foreground'
									: 'bg-muted text-muted-foreground',
							)}
						>
							<Icon size={20} weight={isActive ? 'fill' : 'duotone'} />
						</div>
						<div className="min-w-0">
							<p
								className={cn(
									'text-sm font-semibold',
									isActive ? 'text-foreground' : 'text-foreground',
								)}
							>
								{option.label}
							</p>
							<p className="mt-0.5 text-xs text-muted-foreground">
								{option.description}
							</p>
						</div>
					</button>
				);
			})}
		</div>
	);
}
