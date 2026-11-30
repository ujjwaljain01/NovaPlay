// src/hooks/useSidebarShortcut.ts

import { useEffect } from 'react';

import { useToggleAppSidebar } from './useToggleAppSidebar';

export function useSidebarShortcut() {
	const toggleSidebar = useToggleAppSidebar();

	useEffect(() => {
		function handleKeyDown(e: KeyboardEvent) {
			if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
				e.preventDefault();

				toggleSidebar();
			}
		}

		window.addEventListener('keydown', handleKeyDown);

		return () => window.removeEventListener('keydown', handleKeyDown);
	}, [toggleSidebar]);
}
