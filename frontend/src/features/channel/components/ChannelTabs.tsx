import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
	ChatTextIcon,
	PlaylistIcon,
	VideoCameraIcon,
} from '@/components/icons';
import { cn } from '@/lib/utils';

export type ChannelTab = 'videos' | 'tweets' | 'playlists';

interface ChannelTabsProps {
	activeTab: ChannelTab;
	onTabChange: (tab: ChannelTab) => void;
}

const TABS: Array<{
	id: ChannelTab;
	label: string;
	icon: (active: boolean) => ReactNode;
}> = [
	{
		id: 'videos',
		label: 'Videos',
		icon: (active) => <VideoCameraIcon size={16} weight={active ? 'fill' : 'regular'} />,
	},
	{
		id: 'tweets',
		label: 'Tweets',
		icon: (active) => <ChatTextIcon size={16} weight={active ? 'fill' : 'regular'} />,
	},
	{
		id: 'playlists',
		label: 'Playlists',
		icon: (active) => <PlaylistIcon size={16} weight={active ? 'fill' : 'regular'} />,
	},
];

export function ChannelTabs({ activeTab, onTabChange }: ChannelTabsProps) {
	const shouldReduceMotion = useReducedMotion();

	return (
		<div
			role="tablist"
			aria-label="Channel sections"
			className="flex items-center gap-1 border-b border-[var(--border)] pb-2"
		>
			{TABS.map((tab) => {
				const isActive = activeTab === tab.id;
				return (
					<button
						key={tab.id}
						type="button"
						role="tab"
						aria-selected={isActive}
						onClick={() => onTabChange(tab.id)}
						className={cn(
							'relative inline-flex items-center gap-2 rounded-[3px] px-4 py-2 text-sm font-medium transition-colors duration-200',
							isActive
								? 'bg-[var(--video-card-hover)] text-[var(--foreground)]'
								: 'text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]',
						)}
					>
						{tab.icon(isActive)}
						<span>{tab.label}</span>
						{isActive ? (
							<motion.span
								layoutId={shouldReduceMotion ? undefined : 'channel-tab-indicator'}
								aria-hidden="true"
								className="absolute -bottom-[9px] left-3 right-3 h-px bg-foreground"
								transition={{
									type: 'spring',
									stiffness: 420,
									damping: 36,
								}}
							/>
						) : null}
					</button>
				);
			})}
		</div>
	);
}
