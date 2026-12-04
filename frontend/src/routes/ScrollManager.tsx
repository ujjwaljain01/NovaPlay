import { useEffect, useLayoutEffect, useRef } from 'react';
import {
	Outlet,
	ScrollRestoration,
	useLocation,
	useNavigationType,
} from 'react-router-dom';
import {
	createScrollPositionRegistry,
	isScrollCancelKey,
	startAsyncScrollRestoration,
} from './scroll-restoration';

function getSessionStorageSafe(): Storage | null {
	if (typeof window === 'undefined') return null;
	try {
		return window.sessionStorage;
	} catch {
		return null;
	}
}

const scrollRegistry = createScrollPositionRegistry(getSessionStorageSafe());

/**
 * Router-level scroll manager that delegates standard PUSH/POP scroll handling to
 * React Router's <ScrollRestoration /> while stabilizing POP offsets for async-loaded lists.
 */
export function ScrollManager() {
	const location = useLocation();
	const navigationType = useNavigationType();
	const activeKeyRef = useRef(location.key);
	const isRestoringRef = useRef(false);

	useEffect(() => {
		const handleScroll = () => {
			if (isRestoringRef.current) return;
			scrollRegistry.set(activeKeyRef.current, window.scrollY);
		};

		window.addEventListener('scroll', handleScroll, { passive: true });
		return () => {
			window.removeEventListener('scroll', handleScroll);
		};
	}, []);

	useLayoutEffect(() => {
		activeKeyRef.current = location.key;

		if (navigationType !== 'POP') {
			isRestoringRef.current = false;
			if (!location.hash) {
				window.scrollTo({ top: 0, behavior: 'instant' });
			}
			scrollRegistry.set(location.key, location.hash ? window.scrollY : 0);
			return;
		}

		const targetY = scrollRegistry.get(location.key);
		if (targetY === undefined || targetY <= 0) {
			isRestoringRef.current = false;
			return;
		}

		isRestoringRef.current = true;
		const cancelRestoration = startAsyncScrollRestoration({
			targetY,
			getMetrics: () => ({
				scrollHeight: document.documentElement.scrollHeight,
				viewportHeight: window.innerHeight,
				scrollY: window.scrollY,
			}),
			scrollToY: (y) => {
				window.scrollTo({ top: y, behavior: 'instant' });
			},
			observeResize: (onResize) => {
				if (typeof ResizeObserver === 'undefined') {
					return () => {};
				}
				const observer = new ResizeObserver(() => {
					onResize();
				});
				const mainEl = document.querySelector('main');
				if (mainEl) {
					observer.observe(mainEl);
				}
				observer.observe(document.body);
				return () => observer.disconnect();
			},
			registerCancelListeners: (onCancel) => {
				const handleKeyDown = (event: KeyboardEvent) => {
					if (isScrollCancelKey(event.key)) {
						onCancel();
					}
				};
				window.addEventListener('wheel', onCancel, { passive: true, once: true });
				window.addEventListener('touchstart', onCancel, { passive: true, once: true });
				window.addEventListener('pointerdown', onCancel, { passive: true, once: true });
				window.addEventListener('keydown', handleKeyDown);
				return () => {
					window.removeEventListener('wheel', onCancel);
					window.removeEventListener('touchstart', onCancel);
					window.removeEventListener('pointerdown', onCancel);
					window.removeEventListener('keydown', handleKeyDown);
				};
			},
			onDone: () => {
				isRestoringRef.current = false;
				scrollRegistry.set(location.key, window.scrollY);
			},
		});

		return () => {
			isRestoringRef.current = false;
			cancelRestoration();
		};
	}, [location.key, location.hash, navigationType]);

	return <ScrollRestoration getKey={(loc) => loc.key} />;
}

/**
 * Root router branch wrapper keeping <ScrollManager /> mounted across all
 * public, protected, guest, and fallback routes.
 */
export function RootRouteShell() {
	return (
		<>
			<Outlet />
			<ScrollManager />
		</>
	);
}
