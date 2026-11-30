import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import test from 'node:test';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { tokenVault } from '../shared/onelink/registry-server.mjs';

const requireWranglerDependency = createRequire(import.meta.resolve('wrangler'));
const { build } = requireWranglerDependency('esbuild');
const { Miniflare, Response, convertV4MiniflareOptions } = requireWranglerDependency('miniflare');
const registryCommit = 'aa2a3680de03d5e6621bb991d388c4081cc2916d';
const issuer = 'https://domislink-sso-registry-staging.example.workers.dev';
const origin = 'https://domislink-onelink-staging.example.workers.dev';
const registryOrigin = 'https://domislink-services-registry-staging.example.workers.dev';
const audience = 'domislink-central-services-registry';

async function bundle(entry, workingDirectory = process.cwd()) {
  const { outputFiles } = await build({
    absWorkingDir: workingDirectory,
    entryPoints: [entry], bundle: true, format: 'esm', platform: 'browser', write: false
  });
  return outputFiles[0].text;
}

async function applySchema(db, path) {
  const source = await readFile(path, 'utf8');
  const statements = source.replace(/^\s*--.*$/gm, '').split(';').map(sql => sql.trim()).filter(Boolean);
  await db.batch(statements.map(sql => db.prepare(sql)));
}

test('OneLink and pinned Registry Workers discover capabilities across separate local D1 bindings', async t => {
  const fixture = resolve(process.env.REGISTRY_REVIEW_ROOT || '../rapid-registry');
  execFileSync('git', ['-C', fixture, 'diff', '--exit-code', registryCommit, '--', 'src', 'sdk', 'migrations', 'package-lock.json'], {
    stdio: 'pipe'
  });
  const { privateKey, publicKey } = await generateKeyPair('RS256');
  const jwk = { ...await exportJWK(publicKey), kid: 'registry-review', alg: 'RS256' };
  const [registryScript, oneLinkScript] = await Promise.all([
    bundle('src/index.js', fixture),
    bundle('services/onelink-registry/src/staging-auth.mjs')
  ]);
  const registry = new Miniflare(convertV4MiniflareOptions({
    script: registryScript, modules: true, compatibilityDate: '2025-01-09', d1Databases: ['DB'],
    bindings: { SSO_ISSUER: issuer, SSO_JWKS_URL: issuer + '/oauth/jwks', REGISTRY_AUDIENCE: audience },
    outboundService: request => {
      assert.equal(request.url, issuer + '/oauth/jwks');
      return Response.json({ keys: [jwk] });
    }
  }));
  t.after(() => registry.dispose());
  const vaultKey = new Uint8Array(32).fill(11);
  const tokenVaultKey = Buffer.from(vaultKey).toString('hex');
  let upstreamRequest;
  let redirectNext = false;
  const oneLink = new Miniflare(convertV4MiniflareOptions({
    script: oneLinkScript, modules: true, compatibilityDate: '2025-01-09', d1Databases: ['AUTH_DB'],
    bindings: {
      DEPLOYMENT_ENV: 'staging', OIDC_ISSUER: issuer, OIDC_REDIRECT_URI: origin + '/api/auth/callback',
      OIDC_CLIENT_ID: 'dl_fixture', REGISTRY_VAULT_KEY: tokenVaultKey, REGISTRY_ORIGIN: registryOrigin
    },
    outboundService: request => {
      assert.equal(new URL(request.url).origin, registryOrigin);
      upstreamRequest = request.url;
      if (redirectNext) return Response.redirect('https://different.example/');
      return registry.dispatchFetch(request.url, { method: request.method, headers: request.headers });
    }
  }));
  t.after(() => oneLink.dispose());

  const [registryDb, oneLinkDb] = await Promise.all([registry.getD1Database('DB'), oneLink.getD1Database('AUTH_DB')]);
  await applySchema(registryDb, resolve(fixture, 'migrations/0001_initial.sql'));
  await applySchema(registryDb, resolve(fixture, 'migrations/0002_service_capabilities.sql'));
  await applySchema(oneLinkDb, 'shared/onelink/d1-auth-schema.sql');
  await applySchema(oneLinkDb, 'shared/onelink/registry-token-schema.sql');
  await registryDb.batch([
    registryDb.prepare("INSERT INTO services (id, name, category) VALUES ('portal', 'OneLink', 'identity')"),
    registryDb.prepare("INSERT INTO service_capabilities VALUES ('portal', 'identity')")
  ]);

  const cookie = 'b'.repeat(64);
  const hash = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(cookie))).toString('hex');
  const vault = await tokenVault(vaultKey);
  const accessToken = await new SignJWT({ scope: 'services:read' })
    .setProtectedHeader({ alg: 'RS256', kid: jwk.kid })
    .setIssuer(issuer).setAudience(audience).setSubject('fixture-reader').setExpirationTime('5m').sign(privateKey);
  await oneLinkDb.batch([
    oneLinkDb.prepare('INSERT INTO onelink_sessions VALUES (?,?,?)').bind(hash, 'fixture-reader', Date.now() + 60_000),
    oneLinkDb.prepare('INSERT INTO onelink_registry_tokens VALUES (?,?)')
      .bind(hash, await vault.seal(hash, { access_token: accessToken, refresh_token: 'fixture-value' }))
  ]);

  const call = (path, { signedIn = true, method = 'GET' } = {}) =>
    oneLink.dispatchFetch(origin + '/api/registry/' + path, {
      method, headers: { origin, ...(signedIn ? { cookie: '__Host-onelink=' + cookie } : {}) },
      body: method === 'POST' ? '{}' : undefined
    });
  assert.equal((await call('capabilities', { signedIn: false })).status, 401);
  assert.equal(upstreamRequest, undefined);

  const capabilities = await call('capabilities');
  assert.equal(capabilities.status, 200, `${upstreamRequest || 'No upstream request'}: ${await capabilities.clone().text()}`);
  const catalog = await capabilities.text();
  assert.equal(JSON.parse(catalog).schemaVersion, 1);
  assert.ok(JSON.parse(catalog).capabilities.some(item => item.id === 'identity'));
  assert.ok(!catalog.includes(accessToken));

  const list = await call('services?capability=identity&limit=1&unrecognized=private-value');
  assert.equal(list.status, 200);
  assert.deepEqual((await list.json()).services.map(service => service.id), ['portal']);
  assert.equal(upstreamRequest, registryOrigin + '/v1/services?capability=identity&limit=1');
  assert.equal((await call('services?capability=identity&capability=payments')).status, 400);
  assert.equal((await call('capabilities', { method: 'POST' })).status, 400);
  assert.equal((await call('approvals')).status, 403);
  redirectNext = true;
  assert.equal((await call('capabilities')).status, 400);
  assert.equal(upstreamRequest, registryOrigin + '/v1/capabilities');
  assert.equal((await registryDb.prepare('SELECT COUNT(*) AS n FROM audit_events').first()).n, 0);
  await assert.rejects(() => oneLinkDb.prepare('SELECT COUNT(*) FROM services').first());
  await assert.rejects(() => registryDb.prepare('SELECT COUNT(*) FROM onelink_sessions').first());
});
