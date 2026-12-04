import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const readStudioFile = (relativePath) =>
	readFileSync(new URL(relativePath, import.meta.url), 'utf8');

test('StudioPage mounts StudioAnalyticsSection below StudioStatsGrid without altering KPI cards', () => {
	const studioPage = readStudioFile('../src/pages/StudioPage.tsx');
	const statsGrid = readStudioFile(
		'../src/features/studio/components/StudioStatsGrid.tsx',
	);

	const statsIndex = studioPage.indexOf('<StudioStatsGrid');
	const analyticsIndex = studioPage.indexOf('<StudioAnalyticsSection');
	assert.ok(statsIndex > -1, 'StudioStatsGrid must be rendered');
	assert.ok(analyticsIndex > statsIndex, 'StudioAnalyticsSection must render below StudioStatsGrid');

	assert.match(statsGrid, /label="Videos"/);
	assert.match(statsGrid, /label="Total Views"/);
	assert.match(statsGrid, /label="Subscribers"/);
	assert.match(statsGrid, /label="Comments"/);
	assert.match(statsGrid, /label="Likes"/);
	assert.equal(statsGrid.includes('recharts'), false);
});

test('StudioAnalyticsSkeleton exposes accessible loading semantics and matches 2-column chart layout', () => {
	const skeletons = readStudioFile(
		'../src/features/studio/components/StudioSkeletons.tsx',
	);
	assert.match(skeletons, /export function StudioAnalyticsSkeleton/);
	assert.match(skeletons, /aria-label="Loading studio analytics"/);
	assert.match(skeletons, /aria-busy="true"/);
	assert.match(skeletons, /lg:grid-cols-2/);
	assert.match(skeletons, /h-\[260px\]/);
});

test('StudioAnalyticsSection wires loading, isolated error retry, zero-history empty state, and range controls', () => {
	const section = readStudioFile(
		'../src/features/studio/components/StudioAnalyticsSection.tsx',
	);

	assert.match(section, /useStudioAnalytics\(range,\s*granularity\)/);
	assert.match(section, /loader=\{<StudioAnalyticsSkeleton \/>\}/);
	assert.match(section, /<QueryErrorState/);
	assert.match(section, /isRetrying=\{isFetching\}/);
	assert.match(section, /onRetry=\{\(\) => void refetch\(\)\}/);
	assert.match(section, /hasStudioAnalyticsActivity\(analytics\.totals\)/);
	assert.match(section, /<EmptyState/);
	assert.match(section, /aria-label="Analytics date range"/);
	assert.match(section, /aria-pressed=\{isSelected\}/);
	assert.match(section, /min-h-11/);
	assert.match(section, /grid-cols-1 gap-4 lg:grid-cols-2/);
});

test('Chart primitives use theme tokens only, respect reduced motion, and expose keyboard and screen-reader access', () => {
	const chartFiles = [
		'../src/features/studio/components/StudioChartTooltip.tsx',
		'../src/features/studio/components/StudioChartAccessiblePanel.tsx',
		'../src/features/studio/components/StudioAudienceTrendChart.tsx',
		'../src/features/studio/components/StudioEngagementChart.tsx',
	];

	for (const file of chartFiles) {
		const source = readStudioFile(file);
		assert.equal(
			/#[0-9a-fA-F]{3,8}\b|oklch\(/i.test(source),
			false,
			`Hardcoded color literal found in ${file}`,
		);
	}

	const audienceChart = readStudioFile(
		'../src/features/studio/components/StudioAudienceTrendChart.tsx',
	);
	const engagementChart = readStudioFile(
		'../src/features/studio/components/StudioEngagementChart.tsx',
	);
	const accessiblePanel = readStudioFile(
		'../src/features/studio/components/StudioChartAccessiblePanel.tsx',
	);

	assert.match(audienceChart, /useReducedMotion\(\)/);
	assert.match(audienceChart, /isAnimationActive=\{!shouldReduceMotion\}/);
	assert.match(audienceChart, /var\(--chart-1\)/);
	assert.match(audienceChart, /var\(--chart-3\)/);

	assert.match(engagementChart, /useReducedMotion\(\)/);
	assert.match(engagementChart, /isAnimationActive=\{!shouldReduceMotion\}/);
	assert.match(engagementChart, /var\(--chart-2\)/);
	assert.match(engagementChart, /var\(--chart-5\)/);

	assert.match(accessiblePanel, /className="sr-only"/);
	assert.match(accessiblePanel, /aria-live="polite"/);
	assert.match(accessiblePanel, /ArrowRight/);
	assert.match(accessiblePanel, /ArrowLeft/);
	assert.match(accessiblePanel, /aria-expanded=\{showTable\}/);
	assert.match(accessiblePanel, /<table/);
});
