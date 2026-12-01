import { PlayIcon } from '@/components/icons';
import { cn } from '@/lib/utils';
import {
	getLogoLoaderAccessibilityProps,
	getLogoLoaderPlacementClasses,
	getLogoLoaderSizeClasses,
	type LogoLoaderPlacement,
	type LogoLoaderSize,
} from './logo-loader.utils';

export interface LogoLoaderProps {
	size?: LogoLoaderSize;
	animate?: boolean;
	ariaLabel?: string;
	placement?: LogoLoaderPlacement;
	inline?: boolean;
	fullScreen?: boolean;
	className?: string;
}

export function LogoLoader({
	size = 'md',
	animate = true,
	ariaLabel,
	placement,
	inline = false,
	fullScreen = false,
	className,
}: LogoLoaderProps) {
	const resolvedPlacement: LogoLoaderPlacement =
		placement ?? (fullScreen ? 'screen' : inline ? 'inline' : 'section');
	const sizeClasses = getLogoLoaderSizeClasses(size);
	const placementClass = getLogoLoaderPlacementClasses(resolvedPlacement);
	const a11yProps = getLogoLoaderAccessibilityProps({
		animate,
		ariaLabel,
	});

	return (
		<div {...a11yProps} className={cn(placementClass, className)}>
			<span
				aria-hidden="true"
				className={cn(
					'relative inline-flex shrink-0 items-center justify-center rounded-[3px] bg-(--card)/70',
					sizeClasses.wrapper,
				)}
			>
				<PlayIcon
					data-logo-loader
					weight="fill"
					className={cn(
						'translate-x-[0.5px] fill-white transition-transform duration-300',
						animate && 'animate-pulse motion-reduce:animate-none',
						sizeClasses.icon,
					)}
				/>
			</span>
		</div>
	);
}
