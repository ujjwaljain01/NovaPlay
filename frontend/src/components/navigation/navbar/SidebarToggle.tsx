// src/components/navigation/navbar/SidebarToggle.tsx

import { ListIcon } from '@/components/icons';
import { motion, useReducedMotion } from 'motion/react';

import { Button } from '@/components/ui/button';

import { useIsMobile } from '@/hooks/useIsMobile';
import { useToggleAppSidebar } from '@/hooks/useToggleAppSidebar';

import { useSidebarCollapsed } from '@/store/sidebar.selector';

export function SidebarToggle() {
	const isMobile = useIsMobile();

	const collapsed = useSidebarCollapsed();
	const shouldReduceMotion = useReducedMotion();

	const handleClick = useToggleAppSidebar();

	return (
		<Button
			size="icon"
			variant="ghost"
			onClick={handleClick}
			className="relative rounded-[3px]"
		>
			<motion.div
				initial={false}
				animate={{
					rotate: !shouldReduceMotion && collapsed && !isMobile ? 180 : 0,
					scale: 1,
				}}
				whileHover={shouldReduceMotion ? undefined : { scale: 1.08 }}
				whileTap={shouldReduceMotion ? undefined : { scale: 0.9 }}
				transition={{
					duration: shouldReduceMotion ? 0 : 0.14,
					ease: [0.22, 1, 0.36, 1],
				}}
			>
				<ListIcon size={20} weight="regular" />
			</motion.div>
		</Button>
	);
}
