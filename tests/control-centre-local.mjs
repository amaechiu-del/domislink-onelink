import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';

const requireRuntime = createRequire(import.meta.resolve('wrangler'));
const { build } = requireRuntime('esbuild');
const { Miniflare, Response, convertV4MiniflareOptions } = requireRuntime('miniflare');
const origin = 'https://domislink-onelink-staging.example.workers.dev';
const directory = new URL('../frontend/dist/', import.meta.url);
const getAsset = pathname => readFile(new URL(pathname.slice(1), directory));

test('OneLink stages the built Control Centre and signals Hub discovery through a valid session', async t => {
  const assets = [];
  const hub = [];
  const { outputFiles } = await build({
    entryPoints: ['services/onelink-registry/src/staging-auth.mjs'],
    bundle: true, format: 'esm', platform: 'browser', write: false
  });
  const runtime = new Miniflare(convertV4MiniflareOptions({
    script: outputFiles[0].text, modules: true, compatibilityDate: '2025-01-09',
    d1Databases: ['AUTH_DB'],
    bindings: {
      DEPLOYMENT_ENV: 'staging',
      OIDC_ISSUER: 'https://domislink-sso-registry-staging.example.workers.dev',
      OIDC_REDIRECT_URI: origin + '/api/auth/callback',
      OIDC_CLIENT_ID: 'dl_fixture'
    },
    serviceBindings: {
      ONELINK_ASSETS: async request => {
        assets.push(request.url);
        assert.equal(request.headers.get('cookie'), null);
        return new Response(request.method === 'HEAD' ? null : await getAsset(new URL(request.url).pathname));
      },
      ENGINEERING_HUB: request => {
        hub.push(new URL(request.url).pathname);
        return new Response('Hub binding fixture');
      }
    }
  }));
  t.after(() => runtime.dispose());
  const db = await runtime.getD1Database('AUTH_DB');
  const source = await readFile(new URL('../shared/onelink/d1-auth-schema.sql', import.meta.url), 'utf8');
  for (const sql of source.replace(/^\s*--.*$/gm, '').split(';').filter(part => part.trim())) {
    await db.prepare(sql).run();
  }
  const token = 'a'.repeat(64);
  const digest = createHash('sha256').update(token).digest('hex');
  await db.prepare('INSERT INTO onelink_sessions VALUES (?, ?, ?)')
    .bind(digest, 'reviewer-fixture', Date.now() + 60_000).run();
  const headers = { cookie: '__Host-onelink=' + token };
  const request = (path, options = {}) => runtime.dispatchFetch(origin + path, options);

  const anon = await request('/api/auth/session');
  assert.equal(anon.status, 401);
  assert.equal(anon.headers.get('link'), null);
  const signed = await request('/api/auth/session', { headers });
  assert.equal(signed.status, 200);
  assert.equal(signed.headers.get('link'), '</engineering/>; rel="related"');
  assert.match(signed.headers.get('cache-control'), /no-store/);
  assert.deepEqual(await signed.json(), { subject: 'reviewer-fixture' });
  const external = await runtime.dispatchFetch('https://neighbor.example/api/auth/session', { headers });
  assert.equal(external.status, 404);
  assert.equal(external.headers.get('link'), null);

  const page = await request('/services.html?fixture=1', { headers });
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /<a id="engineering-hub" href="\/engineering\/" hidden>Open Engineering Hub<\/a>/);
  const assetLinks = Array.from(html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g), match => match[1]);
  assert.ok(assetLinks.length >= 2);
  for (const asset of assetLinks) {
    const response = await request(asset, { headers });
    assert.equal(response.status, 200);
    assert.ok((await response.arrayBuffer()).byteLength > 0);
  }
  assert.equal((await request('/services.html', { method: 'HEAD' })).status, 200);
  assert.equal((await request('/services.html', { method: 'POST' })).status, 404);
  assert.equal((await request('/assets/unrelated.js')).status, 404);
  assert.equal((await runtime.dispatchFetch('https://neighbor.example/services.html')).status, 404);
  assert.deepEqual(assets, [origin + '/services.html', ...assetLinks.map(path => origin + path), origin + '/services.html']);

  assert.equal(await (await request('/engineering/', { headers })).text(), 'Hub binding fixture');
  assert.deepEqual(hub, ['/engineering/']);
});
