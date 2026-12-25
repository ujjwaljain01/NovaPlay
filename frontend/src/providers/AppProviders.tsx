// src/providers/AppProviders.tsx

import type { PropsWithChildren } from 'react';
import { MotionConfig } from 'motion/react';

import { ThemeProvider } from './ThemeProvider';
import { QueryProvider } from './QueryProvider';

export function AppProviders({ children }: PropsWithChildren) {
	return (
		<MotionConfig reducedMotion="user">
			<ThemeProvider>
				<QueryProvider>{children}</QueryProvider>
			</ThemeProvider>
		</MotionConfig>
	);
}
