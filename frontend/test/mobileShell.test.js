import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
	getMobileBottomNavItems,
	getMobileDrawerSections,
	MOBILE_BOTTOM_NAV_IDS,
	MOBILE_DRAWER_EXCLUDED_SECTION_IDS,
} from '../src/components/navigation/mobile/mobile-nav.ts';

const testDir = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(testDir, '..');

function readFrontendFile(relativePath) {
	return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

const SAMPLE_SECTIONS = [
	{
		id: 'main',
		items: [
			{ id: 'home', label: 'Home', href: '/' },
			{ id: 'videos', label: 'Videos', href: '/videos' },
			{ id: 'tweets', label: 'Tweets', href: '/tweets' },
			{ id: 'subscriptions', label: 'Subscriptions', href: '/subscriptions' },
		],
	},
	{
		id: 'create',
		items: [{ id: 'create', label: 'Create', href: '/create' }],
	},
	{
		id: 'you',
		items: [{ id: 'history', label: 'Watch History', href: '/history' }],
	},
	{
		id: 'explore',
		items: [{ id: 'trending', label: 'Trending', href: '/explore/trending' }],
	},
];

test('index.html enables viewport-fit=cover for notched and home-indicator devices', () => {
	const html = readFrontendFile('index.html');
	assert.match(html, /<meta\s+name="viewport"\s+content="[^"]*viewport-fit=cover[^"]*"/i);
});

test('getMobileBottomNavItems returns the 5 primary thumb-zone destinations in order', () => {
	const items = getMobileBottomNavItems(SAMPLE_SECTIONS);
	assert.equal(MOBILE_BOTTOM_NAV_IDS.length, 5);
	assert.deepEqual(
		items.map((item) => item.id),
		['home', 'videos', 'create', 'tweets', 'subscriptions'],
	);
	assert.deepEqual(
		items.map((item) => item.href),
		['/', '/videos', '/create', '/tweets', '/subscriptions'],
	);
});

test('getMobileDrawerSections excludes primary bottom-nav sections without losing secondary navigation', () => {
	assert.equal(MOBILE_DRAWER_EXCLUDED_SECTION_IDS.has('main'), true);
	assert.equal(MOBILE_DRAWER_EXCLUDED_SECTION_IDS.has('create'), true);

	const drawerSections = getMobileDrawerSections(SAMPLE_SECTIONS);
	assert.deepEqual(
		drawerSections.map((section) => section.id),
		['you', 'explore'],
	);
});

test('AppLayout wires MobileBottomNav, safe-area scroll padding, and mobile toast offset', () => {
	const layout = readFrontendFile('src/layouts/AppLayout.tsx');
	assert.match(layout, /<MobileBottomNav\s*\/>/);
	assert.match(layout, /env\(safe-area-inset-bottom\)/);
	assert.match(layout, /env\(safe-area-inset-left\)/);
	assert.match(layout, /env\(safe-area-inset-right\)/);
	assert.match(layout, /mobileOffset=/);
});

test('MobileSidebar filters sections through getMobileDrawerSections and applies safe-area insets', () => {
	const drawer = readFrontendFile('src/components/navigation/sidebar/MobileSidebar.tsx');
	assert.match(drawer, /getMobileDrawerSections\(navigation\)/);
	assert.match(drawer, /env\(safe-area-inset-top\)/);
	assert.match(drawer, /env\(safe-area-inset-bottom\)/);
	assert.match(drawer, /env\(safe-area-inset-left\)/);
});

test('closed sheet surfaces cannot receive pointer input and left sheets move fully off-screen', () => {
	const sheet = readFrontendFile('src/components/ui/sheet.tsx');
	assert.ok(sheet.includes('data-closed:pointer-events-none'));
	assert.ok(sheet.includes('data-closed:invisible'));
	assert.ok(sheet.includes('data-ending-style:pointer-events-none'));
	assert.ok(sheet.includes('[&[hidden]]:hidden'));
	assert.ok(sheet.includes('data-[side=left]:data-closed:-translate-x-full'));
	assert.ok(sheet.includes('data-[side=left]:data-ending-style:-translate-x-full'));

	const drawer = readFrontendFile('src/components/navigation/sidebar/MobileSidebar.tsx');
	assert.match(drawer, /\{open \? \([\s\S]*?<SheetContent[\s\S]*?<\/SheetContent>\s*\) : null\}/);
});

test('mobile drawer closes on link activation and location changes while desktop navigation stays available', () => {
	const drawer = readFrontendFile('src/components/navigation/sidebar/MobileSidebar.tsx');
	assert.match(drawer, /event\.target\.closest\('a\[href\]'\)/);
	assert.match(drawer, /onClick=\{handleNavigationClick\}/);
	assert.match(drawer, /location\.pathname, location\.search, close/);

	const layout = readFrontendFile('src/layouts/AppLayout.tsx');
	assert.match(layout, /const \{ pathname, search \} = useLocation\(\)/);
	assert.match(layout, /\}, \[isMobile, isWatchPage, pathname, search/);

	const sidebar = readFrontendFile('src/components/navigation/sidebar/Sidebar.tsx');
	assert.match(sidebar, /if \(isMobile\)[\s\S]*?<MobileSidebar \/>/);
	assert.match(sidebar, /return <DesktopSidebar \/>/);

	const desktopSidebar = readFrontendFile('src/components/navigation/sidebar/DesktopSidebar.tsx');
	assert.match(desktopSidebar, /hidden h-\[calc\(100vh-4rem\)\] shrink-0 overflow-x-hidden lg:flex lg:flex-col/);
});

test('Navbar and MobileBottomNav enforce safe-area insets and 44px touch targets', () => {
	const navbar = readFrontendFile('src/components/navigation/navbar/Navbar.tsx');
	assert.match(navbar, /env\(safe-area-inset-top\)/);
	assert.match(navbar, /env\(safe-area-inset-left\)/);
	assert.match(navbar, /env\(safe-area-inset-right\)/);
	assert.match(navbar, /h-11 w-11/);

	const bottomNav = readFrontendFile('src/components/navigation/mobile/MobileBottomNav.tsx');
	assert.match(bottomNav, /aria-label="Mobile primary navigation"/);
	assert.match(bottomNav, /aria-current=\{isActive \? 'page' : undefined\}/);
	assert.match(bottomNav, /min-h-12 min-w-11/);
	assert.match(bottomNav, /env\(safe-area-inset-bottom\)/);
	assert.match(bottomNav, /lg:hidden/);
});

test('universal origin-aware MenuModal replaces duplicated desktop/mobile menu trees with touch targets, safe clamping, and reduced motion', () => {
	const menuModal = readFrontendFile('src/components/ui/menu-modal.tsx');
	assert.match(menuModal, /@base-ui\/react\/menu/);
	assert.match(menuModal, /data-slot="menu-modal-content"/);
	assert.match(menuModal, /data-slot="menu-modal-backdrop"/);
	assert.match(menuModal, /collisionPadding\s*=\s*12/);
	assert.match(menuModal, /min-h-11/);
	assert.match(menuModal, /useIsMobile/);
	assert.match(menuModal, /stopPropagation/);

	const globalsCss = readFrontendFile('src/styles/globals.css');
	assert.match(globalsCss, /--menu-modal-open-duration/);
	assert.match(globalsCss, /--menu-modal-close-duration/);
	assert.match(globalsCss, /transform-origin:\s*var\(--transform-origin/);
	assert.match(globalsCss, /\[data-slot='menu-modal-content'\]\[data-starting-style\]/);
	assert.match(globalsCss, /\[data-slot='menu-modal-content'\]\[data-ending-style\]/);
	assert.match(globalsCss, /prefers-reduced-motion:\s*reduce/);

	for (const file of [
		'src/components/theme/ThemeToggle.tsx',
		'src/components/theme/ThemeMenu.tsx',
		'src/components/navigation/navbar/UserMenu.tsx',
		'src/features/search/components/SearchFilters.tsx',
		'src/features/videos/components/VideoMenu.tsx',
	]) {
		const content = readFrontendFile(file);
		assert.match(content, /from '@\/components\/ui\/menu-modal'/, `${file} should use universal MenuModal`);
		assert.equal(content.includes('DropdownMenu'), false, `${file} should not use legacy DropdownMenu directly`);
		assert.equal(content.includes('BottomSheet'), false, `${file} should not duplicate BottomSheet tree`);
	}

	const bottomSheet = readFrontendFile('src/components/ui/bottom-sheet.tsx');
	assert.match(bottomSheet, /data-slot="bottom-sheet-drag-handle"/);
	assert.match(bottomSheet, /useReducedMotion/);
	assert.match(bottomSheet, /env\(safe-area-inset-bottom\)/);
	assert.match(bottomSheet, /min-h-12/);
});

test('sheet close control, mobile drawer focus rings, reduced motion, and layout skip link meet accessibility polish invariants', () => {
	const sheet = readFrontendFile('src/components/ui/sheet.tsx');
	assert.match(sheet, /size-11\s+touch-manipulation/);
	assert.match(sheet, /lg:size-8/);
	assert.match(sheet, /\[@media\(pointer:coarse\)\]:size-11/);
	assert.match(sheet, /focus-visible:outline-2\s+focus-visible:-outline-offset-2\s+focus-visible:outline-\[var\(--ring\)\]/);
	assert.match(sheet, /motion-reduce:transition-none/);
	assert.match(sheet, /motion-reduce:data-starting-style:opacity-100/);

	const drawer = readFrontendFile('src/components/navigation/sidebar/MobileSidebar.tsx');
	assert.match(drawer, /\[&_a:focus-visible\]:outline-2/);
	assert.match(drawer, /\[&_button:focus-visible\]:outline-2/);
	assert.match(drawer, /motion-reduce:\[&_\*\]:transition-none/);
	assert.match(drawer, /touch-manipulation/);

	const layout = readFrontendFile('src/layouts/AppLayout.tsx');
	assert.match(layout, /href="#main-content"/);
	assert.match(layout, /id="main-content"/);
	assert.match(layout, /offset=\{/);
});
