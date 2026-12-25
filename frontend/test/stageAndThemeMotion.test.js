import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nextModalStageState } from '../src/components/motion/modal-stage.ts';
import {
	buildLiquidWaveKeyframes,
	buildLiquidWavePolygon,
	computeMaxWipeRadius,
	computeWipeOrigin,
	LIQUID_WAVE_KEYFRAME_COUNT,
	LIQUID_WAVE_VERTEX_COUNT,
	resolveTargetTheme,
} from '../src/components/motion/theme-wipe.utils.ts';

test('nextModalStageState tracks stacked dialogs and never goes negative', () => {
	assert.deepEqual(nextModalStageState(0, 1), { count: 1, isActive: true });
	assert.deepEqual(nextModalStageState(1, 1), { count: 2, isActive: true });
	assert.deepEqual(nextModalStageState(2, -1), { count: 1, isActive: true });
	assert.deepEqual(nextModalStageState(1, -1), { count: 0, isActive: false });
	assert.deepEqual(nextModalStageState(0, -1), { count: 0, isActive: false });
});

test('resolveTargetTheme resolves system theme to dark or light and preserves explicit themes', () => {
	assert.equal(resolveTargetTheme('system', true), 'dark');
	assert.equal(resolveTargetTheme('system', false), 'light');
	assert.equal(resolveTargetTheme('light', true), 'light');
	assert.equal(resolveTargetTheme('dark', false), 'dark');
	assert.equal(resolveTargetTheme('night', false), 'night');
});

test('computeWipeOrigin centers on the trigger rect and falls back gracefully', () => {
	const origin = computeWipeOrigin(
		{ left: 1200, top: 16, width: 36, height: 36 },
		1440,
		900,
	);
	assert.equal(origin.x, 1218);
	assert.equal(origin.y, 34);
	assert.ok(origin.startRadius >= 10 && origin.startRadius <= 18);

	const fallback = computeWipeOrigin(null, 1280, 720);
	assert.equal(fallback.x, 1232);
	assert.equal(fallback.y, 48);
	assert.ok(fallback.startRadius > 0);
});

test('computeMaxWipeRadius always covers the farthest viewport corner with overscan', () => {
	const radius = computeMaxWipeRadius(1200, 32, 1280, 720, 1.12);
	const farthest = Math.hypot(1200, 688);
	assert.ok(radius >= Math.ceil(farthest * 1.12));
	assert.ok(radius > farthest);
});

test('buildLiquidWavePolygon and buildLiquidWaveKeyframes emit consistent vertex counts and organic mid-flight variation', () => {
	const startPoly = buildLiquidWavePolygon({
		originX: 640,
		originY: 360,
		radius: 100,
		progress: 0,
	});
	const midPoly = buildLiquidWavePolygon({
		originX: 640,
		originY: 360,
		radius: 100,
		progress: 0.5,
	});
	const endPoly = buildLiquidWavePolygon({
		originX: 640,
		originY: 360,
		radius: 100,
		progress: 1,
	});

	for (const poly of [startPoly, midPoly, endPoly]) {
		assert.match(poly, /^polygon\(.+\)$/);
		const coords = poly.slice('polygon('.length, -1).split(',');
		assert.equal(coords.length, LIQUID_WAVE_VERTEX_COUNT);
	}

	// Envelope peaks mid-flight so the meniscus ripples organically, then settles cleanly at t=0 and t=1
	assert.equal(startPoly, endPoly);
	assert.notEqual(midPoly, startPoly);

	const keyframes = buildLiquidWaveKeyframes({
		originX: 1200,
		originY: 36,
		startRadius: 16,
		maxRadius: 1600,
	});
	assert.equal(keyframes.length, LIQUID_WAVE_KEYFRAME_COUNT);
	assert.equal(keyframes[0].offset, 0);
	assert.equal(keyframes[keyframes.length - 1].offset, 1);
	for (const frame of keyframes) {
		assert.equal(typeof frame.clipPath, 'string');
		assert.match(frame.clipPath, /^polygon\(.+\)$/);
	}
});

test('modal stage focus and dim animation respects solid surfaces without backdrop blur', () => {
	const dialogSrc = readFileSync(
		new URL('../src/components/ui/dialog.tsx', import.meta.url),
		'utf8',
	);
	const appLayoutSrc = readFileSync(
		new URL('../src/layouts/AppLayout.tsx', import.meta.url),
		'utf8',
	);
	const globalsCss = readFileSync(
		new URL('../src/styles/globals.css', import.meta.url),
		'utf8',
	);

	assert.match(dialogSrc, /acquireModalStage/);
	assert.doesNotMatch(dialogSrc, /backdrop-blur/);
	assert.match(appLayoutSrc, /data-modal-stage-surface/);

	assert.match(globalsCss, /\[data-modal-stage-surface\]/);
	assert.match(globalsCss, /html:has\(\[data-slot='dialog-overlay'\]:not\(\[data-ending-style\]\)\)/);
	assert.match(globalsCss, /radial-gradient\(/);
	assert.doesNotMatch(
		globalsCss.match(/\[data-slot='dialog-overlay'\]\s*\{[\s\S]*?\}/)?.[0] ?? '',
		/backdrop-filter/,
	);
	assert.match(globalsCss, /prefers-reduced-motion:\s*reduce/);
});

test('theme toggle and settings theme selector trigger liquid wipe with source growth', () => {
	const themeToggleSrc = readFileSync(
		new URL('../src/components/theme/ThemeToggle.tsx', import.meta.url),
		'utf8',
	);
	const themeMenuSrc = readFileSync(
		new URL('../src/components/theme/ThemeMenu.tsx', import.meta.url),
		'utf8',
	);
	const settingsSrc = readFileSync(
		new URL('../src/pages/SettingsPage.tsx', import.meta.url),
		'utf8',
	);
	const themeWipeSrc = readFileSync(
		new URL('../src/components/motion/theme-wipe.ts', import.meta.url),
		'utf8',
	);
	const globalsCss = readFileSync(
		new URL('../src/styles/globals.css', import.meta.url),
		'utf8',
	);

	assert.match(themeToggleSrc, /data-theme-toggle-trigger/);
	assert.match(themeToggleSrc, /theme-wipe-source/);
	assert.match(themeToggleSrc, /sourceRef=\{triggerRef\}/);
	assert.match(themeMenuSrc, /runThemeLiquidWipe/);
	assert.match(settingsSrc, /runThemeLiquidWipe/);
	assert.match(settingsSrc, /theme-wipe-source/);

	assert.match(themeWipeSrc, /startViewTransition/);
	assert.match(themeWipeSrc, /::view-transition-new\(root\)/);
	assert.match(themeWipeSrc, /prefers-reduced-motion:\s*reduce/);
	assert.match(themeWipeSrc, /flushSync/);

	assert.match(globalsCss, /data-theme-transitioning='true'/);
	assert.match(globalsCss, /theme-source-grow-a/);
	assert.match(globalsCss, /theme-source-ring-a/);
});
