import { useEffect, useRef, useState } from 'react';
import {
	ChatCircleDotsIcon,
	EyeIcon,
	HeartIcon,
	UsersIcon,
	VideoCameraIcon,
} from '@/components/icons';
import { animate, motion, useReducedMotion } from 'motion/react';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingTransition } from '@/components/common/LoadingTransition';
import { QueryErrorState } from '@/components/common/QueryErrorState';
import { formatViews } from '@/lib/format-views';
import type { StudioStats } from '../types/studio.schemas';
import { StudioStatsSkeleton } from './StudioSkeletons';

interface StudioStatsGridProps {
	stats?: StudioStats;
	isLoading: boolean;
	isError: boolean;
	isRetrying?: boolean;
	onRetry?: () => void;
}

export function StudioStatsGrid({
	stats,
	isLoading,
	isError,
	isRetrying = false,
	onRetry,
}: StudioStatsGridProps) {
	return (
		<LoadingTransition
			isLoading={isLoading}
			size="md"
			placement="section"
			ariaLabel="Loading studio stats"
			loader={<StudioStatsSkeleton />}
		>
			{isError || !stats ? (
				onRetry ? (
					<QueryErrorState
						icon={<VideoCameraIcon size={24} aria-hidden="true" />}
						title="Unable to load channel stats"
						description="Please check your connection and try again."
						compact
						isRetrying={isRetrying}
						onRetry={onRetry}
					/>
				) : (
					<EmptyState
						icon={<VideoCameraIcon size={40} />}
						title="Unable to load channel stats"
						description="Please refresh or try again in a moment."
					/>
				)
			) : (
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
					<StatCard
						label="Videos"
						value={stats.videos}
						icon={<VideoCameraIcon size={18} />}
					/>
					<StatCard
						label="Total Views"
						value={stats.totalViews}
						icon={<EyeIcon size={18} />}
					/>
					<StatCard
						label="Subscribers"
						value={stats.subscriberCount}
						icon={<UsersIcon size={18} />}
					/>
					<StatCard
						label="Comments"
						value={stats.totalComments}
						icon={<ChatCircleDotsIcon size={18} />}
					/>
					<StatCard
						label="Likes"
						value={stats.totalLikes}
						icon={<HeartIcon size={18} />}
					/>
				</div>
			)}
		</LoadingTransition>
	);
}

function AnimatedKpiValue({ value }: { value: number }) {
	const shouldReduceMotion = useReducedMotion();
	const [displayValue, setDisplayValue] = useState(() =>
		shouldReduceMotion ? value : 0,
	);
	const currentRef = useRef(0);

	useEffect(() => {
		if (shouldReduceMotion) {
			currentRef.current = value;
			return;
		}
		const from = currentRef.current;
		if (from === value) return;
		const controls = animate(from, value, {
			duration: 0.55,
			ease: [0.22, 1, 0.36, 1],
			onUpdate: (latest) => {
				const rounded = Math.round(latest);
				currentRef.current = rounded;
				setDisplayValue(rounded);
			},
			onComplete: () => {
				currentRef.current = value;
				setDisplayValue(value);
			},
		});
		return () => controls.stop();
	}, [value, shouldReduceMotion]);

	return <>{formatViews(shouldReduceMotion ? value : displayValue)}</>;
}

function StatCard({
	label,
	value,
	icon,
}: {
	label: string;
	value: number;
	icon: React.ReactNode;
}) {
	const shouldReduceMotion = useReducedMotion();

	return (
		<motion.div
			whileHover={
				shouldReduceMotion
					? undefined
					: {
							backgroundColor: 'var(--video-card-hover)',
							borderColor: 'color-mix(in srgb, var(--border), var(--foreground) 18%)',
						}
			}
			transition={{ duration: shouldReduceMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
			className="creator-kpi-card surface-hover rounded-sm border border-border bg-card p-6"
		>
			<div className="flex items-center justify-between text-muted-foreground">
				<span className="text-xs font-medium">{label}</span>
				{icon}
			</div>
			<p className="tabular-numerics mt-2 text-[30px] leading-none font-bold text-foreground">
				<AnimatedKpiValue value={value} />
			</p>
		</motion.div>
	);
}
