// src/components/theme/ThemeIcon.tsx
import { MoonIcon, SunDimIcon, DesktopIcon, MoonStarsIcon } from '@/components/icons';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { useTheme } from '@/hooks/use-theme';

export function ThemeIcon() {
    const { theme, resolvedTheme } = useTheme();
    const reduceMotion = useReducedMotion();

    // Determine the correct icon and animation key based on current state
    const getIconData = () => {
        if (theme === 'system') {
            return { key: 'system', component: <DesktopIcon weight="fill" size={20} /> };
        }
        if (theme === 'night' || resolvedTheme === 'night') {
            return { key: 'night', component: <MoonStarsIcon weight="fill" size={20} /> };
        }
        if (theme === 'dark' || resolvedTheme === 'dark') {
            return { key: 'dark', component: <MoonIcon weight="fill" size={20} /> };
        }
        return { key: 'light', component: <SunDimIcon weight="fill" size={20} /> };
    };

    const { key, component } = getIconData();

    return (
        <AnimatePresence mode="wait" initial={false}>
            <motion.div
                key={key}
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, rotate: -72, scale: 0.48 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, rotate: 54, scale: 0.56 }}
                transition={
                    reduceMotion
                        ? { duration: 0.14, ease: 'easeOut' }
                        : { duration: 0.28, ease: [0.16, 1, 0.3, 1] }
                }
                className="absolute inset-0 flex items-center justify-center text-foreground"
            >
                {component}
            </motion.div>
        </AnimatePresence>
    );
}
