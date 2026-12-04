import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const testDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(testDir, '..', '..');

test('Vercel rewrites client routes to the SPA entry point and leaves API paths alone', () => {
	const configPath = path.join(repoRoot, 'vercel.json');
	assert.equal(fs.existsSync(configPath), true, 'root vercel.json should exist');

	const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
	assert.equal(config.$schema, 'https://openapi.vercel.sh/vercel.json');
	assert.equal(config.rewrites.length, 1);

	const [rewrite] = config.rewrites;
	assert.equal(rewrite.source, '/((?!api/).*)');
	assert.equal(rewrite.destination, '/index.html');

	const matchesRewrite = new RegExp(`^${rewrite.source}$`);
	for (const route of ['/videos', '/watch/123', '/channel/alex']) {
		assert.equal(matchesRewrite.test(route), true, `${route} should use the SPA rewrite`);
	}

	assert.equal(matchesRewrite.test('/api/v1/healthcheck'), false);
});
