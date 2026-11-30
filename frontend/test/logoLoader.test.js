import test from 'node:test';
import assert from 'node:assert/strict';
import {
	getLogoLoaderAccessibilityProps,
	getLogoLoaderPlacementClasses,
	getLogoLoaderSizeClasses,
	LOGO_LOADER_PLACEMENT_CLASSES,
	LOGO_LOADER_SIZE_CLASSES,
} from '../src/components/common/logo-loader.utils.ts';

test('LOGO_LOADER_SIZE_CLASSES defines xs, sm, md, and lg dimensions', () => {
	assert.deepEqual(Object.keys(LOGO_LOADER_SIZE_CLASSES), [
		'xs',
		'sm',
		'md',
		'lg',
	]);
	assert.equal(getLogoLoaderSizeClasses('xs').wrapper, 'h-4 w-4');
	assert.equal(getLogoLoaderSizeClasses('sm').wrapper, 'h-8 w-8');
	assert.equal(getLogoLoaderSizeClasses('md').wrapper, 'h-12 w-12');
	assert.equal(getLogoLoaderSizeClasses('lg').wrapper, 'h-16 w-16');
});

test('LOGO_LOADER_PLACEMENT_CLASSES centers page, screen, and section loaders vertically and horizontally', () => {
	assert.deepEqual(Object.keys(LOGO_LOADER_PLACEMENT_CLASSES), [
		'inline',
		'section',
		'page',
		'screen',
	]);
	assert.match(getLogoLoaderPlacementClasses('page'), /items-center/);
	assert.match(getLogoLoaderPlacementClasses('page'), /justify-center/);
	assert.match(getLogoLoaderPlacementClasses('screen'), /min-h-screen/);
	assert.match(getLogoLoaderPlacementClasses('screen'), /items-center/);
	assert.match(getLogoLoaderPlacementClasses('screen'), /justify-center/);
	assert.match(getLogoLoaderPlacementClasses('section'), /items-center/);
	assert.match(getLogoLoaderPlacementClasses('section'), /justify-center/);
});

test('getLogoLoaderAccessibilityProps exposes status semantics only when animating', () => {
	const loadingProps = getLogoLoaderAccessibilityProps({
		animate: true,
		ariaLabel: 'Fetching videos',
	});
	assert.equal(loadingProps.role, 'status');
	assert.equal(loadingProps['aria-live'], 'polite');
	assert.equal(loadingProps['aria-label'], 'Fetching videos');

	const defaultLoadingProps = getLogoLoaderAccessibilityProps({
		animate: true,
	});
	assert.equal(defaultLoadingProps.role, 'status');
	assert.equal(defaultLoadingProps['aria-label'], 'Loading');

	const staticProps = getLogoLoaderAccessibilityProps({
		animate: false,
		ariaLabel: 'NovaPlay',
	});
	assert.equal(staticProps.role, undefined);
	assert.equal(staticProps['aria-live'], undefined);
	assert.equal(staticProps['aria-label'], 'NovaPlay');
});
