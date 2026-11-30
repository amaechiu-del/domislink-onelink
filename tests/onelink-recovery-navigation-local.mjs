import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const requireWranglerDependency = createRequire(import.meta.resolve('wrangler'));
const { build } = requireWranglerDependency('esbuild');
const { Miniflare, convertV4MiniflareOptions } = requireWranglerDependency('miniflare');

const issuer = 'https://domislink-sso-registry-staging.example.workers.dev';
const origin = 'https://domislink-onelink-staging.example.workers.dev';

test('local OneLink Worker hands recovery to the validated Central SSO issuer', async t => {
  const { outputFiles } = await build({
    entryPoints: ['services/onelink-registry/src/staging-auth.mjs'],
    bundle: true, format: 'esm', platform: 'browser', write: false
  });
  const worker = new Miniflare(convertV4MiniflareOptions({
    script: outputFiles[0].text, modules: true, compatibilityDate: '2025-01-09',
    d1Databases: ['AUTH_DB'],
    bindings: {
      DEPLOYMENT_ENV: 'staging',
      OIDC_ISSUER: issuer,
      OIDC_REDIRECT_URI: origin + '/api/auth/callback',
      OIDC_CLIENT_ID: 'dl_fixture'
    }
  }));
  t.after(() => worker.dispose());

  const route = '/api/auth/recovery';
  const call = (base, suffix, method = 'GET') => worker.dispatchFetch(base + route + suffix, {
    method, redirect: 'manual',
    body: method === 'POST' ? 'email=fixture%40example.test' : undefined
  });

  // The empty D1 database proves navigation has no dependency on a local account record.
  for (const [query, method] of [
    ['', 'GET'],
    ['?email=fixture%40example.test&return_to=https%3A%2F%2Fother.example', 'GET'],
    ['', 'HEAD']
  ]) {
    const response = await call(origin, query, method);
    assert.equal(response.status, 303);
    assert.equal(response.headers.get('location'), issuer + '/forgot-password');
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
    assert.equal(response.headers.get('set-cookie'), null);
    assert.equal(await response.text(), '');
  }

  const post = await call(origin, '', 'POST');
  assert.equal(post.status, 405);
  assert.equal(post.headers.get('allow'), 'GET, HEAD');
  assert.equal(post.headers.get('location'), null);
  assert.equal((await call('https://different.example', '')).status, 404);
});
