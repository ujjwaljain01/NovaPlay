// src/store/sidebar.store.ts

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface SidebarStore {
	collapsed: boolean;
	mobileOpen: boolean;
	watchOverlayOpen: boolean;

	setCollapsed: (collapsed: boolean) => void;
	toggleSidebar: () => void;

	openMobileSidebar: () => void;
	closeMobileSidebar: () => void;
	toggleMobileSidebar: () => void;

	openWatchOverlay: () => void;
	closeWatchOverlay: () => void;
	toggleWatchOverlay: () => void;
	setWatchOverlayOpen: (open: boolean) => void;
}

export const useSidebarStore = create<SidebarStore>()(
	persist(
		(set, get) => ({
			collapsed: false,

			mobileOpen: false,

			watchOverlayOpen: false,

			setCollapsed: (collapsed) =>
				set({
					collapsed,
				}),

			toggleSidebar: () =>
				set({
					collapsed: !get().collapsed,
				}),

			openMobileSidebar: () =>
				set({
					mobileOpen: true,
				}),

			closeMobileSidebar: () =>
				set({
					mobileOpen: false,
				}),

			toggleMobileSidebar: () =>
				set({
					mobileOpen: !get().mobileOpen,
				}),

			openWatchOverlay: () =>
				set({
					watchOverlayOpen: true,
				}),

			closeWatchOverlay: () =>
				set({
					watchOverlayOpen: false,
				}),

			toggleWatchOverlay: () =>
				set({
					watchOverlayOpen: !get().watchOverlayOpen,
				}),

			setWatchOverlayOpen: (watchOverlayOpen) =>
				set({
					watchOverlayOpen,
				}),
		}),
		{
			name: 'novaplay-sidebar',

			partialize: (state) => ({
				collapsed: state.collapsed,
			}),
		},
	),
);
