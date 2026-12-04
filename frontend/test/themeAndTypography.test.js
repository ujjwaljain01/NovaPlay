import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

function hexToRgb(hex) {
	return hex.match(/\w\w/g).map((x) => parseInt(x, 16) / 255);
}

function linearToSrgb(c) {
	const clamped = Math.max(0, Math.min(1, c));
	return clamped <= 0.0031308
		? 12.92 * clamped
		: 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
}

function oklchToSrgb(L, C, H) {
	const rad = (H * Math.PI) / 180;
	const a = C * Math.cos(rad);
	const b = C * Math.sin(rad);
	const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
	const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
	const s_ = L - 0.0894841775 * a - 1.291485548 * b;
	const l = l_ * l_ * l_;
	const m = m_ * m_ * m_;
	const s = s_ * s_ * s_;
	return [
		linearToSrgb(+4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
		linearToSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
		linearToSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
	];
}

function parseColor(value) {
	const trimmed = value.trim();
	if (trimmed.startsWith('#')) {
		return hexToRgb(trimmed);
	}
	const match = trimmed.match(
		/^oklch\(\s*([\d.]+)%\s+([\d.]+)\s+([\d.]+)\s*\)$/i,
	);
	if (match) {
		return oklchToSrgb(
			parseFloat(match[1]) / 100,
			parseFloat(match[2]),
			parseFloat(match[3]),
		);
	}
	throw new Error(`Unsupported color format in test: ${value}`);
}

function luminance(rgb) {
	const [r, g, b] = rgb.map((c) =>
		c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4),
	);
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a, b) {
	const l1 = luminance(parseColor(a));
	const l2 = luminance(parseColor(b));
	return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function extractThemeBlock(css, themeName) {
	const regex = new RegExp(
		`\\[data-theme="${themeName}"\\]\\s*\\{([\\s\\S]*?)\\}`,
	);
	const match = css.match(regex);
	assert.ok(match, `Missing [data-theme="${themeName}"] block`);
	const tokens = {};
	for (const line of match[1].split('\n')) {
		const tokenMatch = line.match(/^\s*(--[a-z0-9-]+)\s*:\s*([^;]+);/i);
		if (tokenMatch) {
			tokens[tokenMatch[1]] = tokenMatch[2].trim();
		}
	}
	return tokens;
}

test('typography loads locally via @fontsource-variable/geist without Google Fonts requests', () => {
	const mainSrc = readFileSync(
		new URL('../src/main.tsx', import.meta.url),
		'utf8',
	);
	const globalsCss = readFileSync(
		new URL('../src/styles/globals.css', import.meta.url),
		'utf8',
	);
	const indexHtml = readFileSync(
		new URL('../index.html', import.meta.url),
		'utf8',
	);

	assert.match(mainSrc, /@fontsource-variable\/geist/);
	assert.doesNotMatch(globalsCss, /fonts\.googleapis\.com/);
	assert.doesNotMatch(indexHtml, /fonts\.googleapis\.com/);
	assert.match(globalsCss, /--font-sans:[\s\S]*?'Geist Variable'/);
	assert.match(globalsCss, /--font-mono:/);
	assert.match(globalsCss, /font-family:\s*var\(--font-sans\)/);
	assert.match(globalsCss, /font-family:\s*var\(--font-mono\)/);
});

test('theme management is owned by next-themes with FOUC prevention and no Zustand theme store', () => {
	const providerSrc = readFileSync(
		new URL('../src/providers/ThemeProvider.tsx', import.meta.url),
		'utf8',
	);
	const hookSrc = readFileSync(
		new URL('../src/hooks/use-theme.ts', import.meta.url),
		'utf8',
	);
	const indexHtml = readFileSync(
		new URL('../index.html', import.meta.url),
		'utf8',
	);

	assert.match(providerSrc, /from 'next-themes'/);
	assert.match(providerSrc, /themes=\{\[\.\.\.SUPPORTED_THEMES\]\}|themes=\{\['light',\s*'dark',\s*'night'\]\}/);
	assert.match(providerSrc, /enableSystem/);
	assert.match(providerSrc, /storageKey=\{THEME_STORAGE_KEY\}|storageKey="NovaPlay-theme"/);
	assert.match(hookSrc, /from 'next-themes'/);
	assert.match(indexHtml, /NovaPlay-theme/);
	assert.match(indexHtml, /viewport-fit=cover/);

	assert.equal(
		existsSync(new URL('../src/store/theme.store.ts', import.meta.url)),
		false,
	);
	assert.equal(
		existsSync(new URL('../src/lib/theme.ts', import.meta.url)),
		false,
	);
});

test('Light, Dark, and Night palettes maintain full token parity and WCAG AA contrast', () => {
	const themesCss = readFileSync(
		new URL('../src/styles/themes.css', import.meta.url),
		'utf8',
	);

	const light = extractThemeBlock(themesCss, 'light');
	const dark = extractThemeBlock(themesCss, 'dark');
	const night = extractThemeBlock(themesCss, 'night');

	const lightKeys = Object.keys(light).sort();
	assert.deepEqual(Object.keys(dark).sort(), lightKeys);
	assert.deepEqual(Object.keys(night).sort(), lightKeys);

	// Night palette surfaces stay distinct from Dark palette
	assert.notEqual(night['--background'], dark['--background']);
	assert.notEqual(night['--card'], dark['--card']);

	for (const [name, tokens] of [
		['light', light],
		['dark', dark],
		['night', night],
	]) {
		assert.ok(
			contrastRatio(tokens['--foreground'], tokens['--background']) >= 4.5,
			`${name} foreground/background contrast`,
		);
		assert.ok(
			contrastRatio(tokens['--muted-foreground'], tokens['--background']) >= 4.5,
			`${name} muted-foreground/background contrast`,
		);
		assert.ok(
			contrastRatio(tokens['--muted-foreground'], tokens['--card']) >= 4.5,
			`${name} muted-foreground/card contrast`,
		);
		assert.ok(
			contrastRatio(tokens['--muted-foreground'], tokens['--popover']) >= 4.5,
			`${name} muted-foreground/popover contrast`,
		);
		assert.ok(
			contrastRatio(tokens['--primary-foreground'], tokens['--primary']) >= 4.5,
			`${name} primary-foreground/primary contrast`,
		);
		assert.ok(
			contrastRatio(tokens['--destructive'], tokens['--card']) >= 4.5,
			`${name} destructive/card contrast`,
		);
		assert.ok(
			contrastRatio(tokens['--success'], tokens['--card']) >= 4.5,
			`${name} success/card contrast`,
		);
		assert.ok(
			contrastRatio(tokens['--warning'], tokens['--card']) >= 4.5,
			`${name} warning/card contrast`,
		);
		assert.ok(
			contrastRatio(tokens['--info'], tokens['--card']) >= 4.5,
			`${name} info/card contrast`,
		);
	}
});
