import { verifyLockfile } from '../scripts/verify-lockfile.mjs';
import { loadSourceManifest, verifyCentralSsoSource } from '../scripts/verify-unified-source.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash, generateKeyPairSync, randomBytes } from 'node:crypto';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import test from 'node:test';
import { SignJWT, jwtVerify } from 'jose';
import { unstable_splitSqlQuery } from 'wrangler';
import { inspectStagingRegistration, stagingRegistrationTarget as target } from '../scripts/inspect-staging-registration.mjs';

const requireRuntime = createRequire(import.meta.resolve('wrangler'));
const { build } = requireRuntime('esbuild');
const { Miniflare, Response, convertV4MiniflareOptions } = requireRuntime('miniflare');
const ssoRoot = resolve(process.env.ONELINK_SSO_REVIEW_ROOT || '../domislink-sso-reproducible');
const expectedSSO = process.env.ONELINK_SSO_REVIEW_SHA || loadSourceManifest().centralSso.commit;
const oneLinkOrigin = new URL(target.callback).origin;
const registryOrigin = 'https://domislink-services-registry-staging.amaechi-u.workers.dev';
const client = 'dl_local_contract';
const admin = 'local-administrator';
const reader = 'local-reader';
const ungranted = 'local-ungranted';
const plan = {
  mode: 'dry-run', environment: 'staging', execute: false, administratorVerified: false,
  registrationAuthorized: false, candidate: target.referenceCandidate,
  worker: target.worker, database: target.database, databaseId: target.databaseId,
  issuer: target.issuer, registryAudience: target.registryAudience, requestedRole: 'admin',
  callback: target.callback, scopes: target.scopes, clientId: client, subject: admin,
};

async function bundle(entry, directory = process.cwd()) {
  return (await build({
    absWorkingDir: directory, entryPoints: [entry], format: 'esm', platform: 'browser', bundle: true, write: false,
  })).outputFiles[0].text;
}
async function apply(db, file) {
  const source = await readFile(file, 'utf8');
  await db.batch(unstable_splitSqlQuery(source).map(sql => db.prepare(sql)));
}
function getCookie(response, name) {
  const found = response.headers.getSetCookie().find(value => value.startsWith(name + '='));
  assert.ok(found, 'Session cookie was missing');
  assert.match(found, /Secure/);
  assert.match(found, /HttpOnly/);
  return found.split(';')[0];
}
const init = { redirect: 'manual' };
const digest = (value, encoding = 'base64url') => createHash('sha256').update(value).digest(encoding);
const authHeaders = session => ({ cookie: session });
const postForm = values => ({
  ...init, method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(values),
});
const count = async (db, table) => (await db.prepare('SELECT count(*) AS count FROM ' + table).first()).count;

test('three actual pinned Workers complete authorization and catalog operations on isolated local D1', async t => {
  const verifiedSource = verifyCentralSsoSource(ssoRoot, expectedSSO);
  t.diagnostic('Central SSO source ' + verifiedSource.commit);
  t.diagnostic('Central SSO independent CI ' + verifiedSource.ciRun);

  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const kid = 'local-sso-contract';
  const unexpected = [];
  const sso = new Miniflare(convertV4MiniflareOptions({
    script: await bundle('recovered/index.js', ssoRoot), modules: true, compatibilityDate: '2025-01-09',
    d1Databases: ['DB'],
    bindings: {
      DEPLOYMENT_ENV: 'staging', SSO_ISSUER: target.issuer, REGISTRY_OIDC_CLIENT_ID: client,
      REGISTRY_OIDC_REDIRECT_URI: target.callback,
      REGISTRY_ACCESS_GRANTS: JSON.stringify({ [admin]: 'admin', [reader]: 'reader' }),
      OIDC_PRIVATE_KEY_PEM: privateKey.export({ type: 'pkcs8', format: 'pem' }),
      OIDC_PUBLIC_KEY_PEM: publicKey.export({ type: 'spki', format: 'pem' }),
      OIDC_KEY_ID: kid,
    },
    outboundService: request => {
      unexpected.push(new URL(request.url).origin);
      return new Response(null, { status: 502 });
    },
  }));
  t.after(() => sso.dispose());

  const manifest = loadSourceManifest();
  const registryRoot = resolve('registry-fixture');
  verifyLockfile(registryRoot, manifest.servicesRegistry.lockfileSha256, manifest.servicesRegistry.commit);
  const registryStatus = execFileSync('git', ['-C', registryRoot, 'status', '--porcelain', '--untracked-files=all', '--', '.', ':(exclude)package-lock.json', ':(exclude)node_modules'], { encoding: 'utf8' }).trim();
  assert.equal(registryStatus, '', 'Registry source contains unapproved changes');
  const migration = await readFile(resolve(registryRoot, 'migrations/0001_initial.sql'));
  assert.equal(createHash('sha1').update('blob ' + migration.length + '\0').update(migration).digest('hex'), manifest.servicesRegistry.migrationBlob);
  const registry = new Miniflare(convertV4MiniflareOptions({
    script: await bundle('src/index.js', registryRoot), modules: true, compatibilityDate: '2025-01-09',
    d1Databases: ['DB'],
    bindings: { SSO_ISSUER: target.issuer, SSO_JWKS_URL: target.issuer + '/oauth/jwks', REGISTRY_AUDIENCE: target.registryAudience },
    async outboundService(request) {
      if (request.url === target.issuer + '/oauth/jwks' && request.method === 'GET') {
        return sso.dispatchFetch(request.url);
      }
      unexpected.push(new URL(request.url).origin);
      return new Response(null, { status: 502 });
    },
  }));
  t.after(() => registry.dispose());
  const registryDb = await registry.getD1Database('DB');
  await apply(registryDb, resolve(registryRoot, 'migrations/0001_initial.sql'));
  let replaceAudience = false;
  let rejectRegistryOnce = false;
  let interruptRevocation = false;
  let refreshExchanges = 0;
  let refreshBarrier;
  let rejectRegistryReads = false;
  const issuedAccess = new Map();
  const registrySubjects = [];
  const refreshTokens = new Map();
  const persistentState = await mkdtemp(resolve(tmpdir(), 'onelink-recovery-'));
  const oneLinkOptions = convertV4MiniflareOptions({
    script: await bundle('services/onelink-registry/src/staging-auth.mjs'),
    modules: true, compatibilityDate: '2025-01-09',
    d1Databases: { AUTH_DB: 'onelink-local-recovery-db' },
    bindings: {
      DEPLOYMENT_ENV: 'staging', OIDC_ISSUER: target.issuer, OIDC_REDIRECT_URI: target.callback, OIDC_CLIENT_ID: client,
      REVOCATION_RETRY_ENABLED: 'true', REGISTRY_ORIGIN: registryOrigin, REGISTRY_VAULT_KEY: randomBytes(32).toString('hex'),
    },
    async outboundService(request) {
      const url = new URL(request.url);
      assert.equal(request.headers.get('cookie'), null);
      if (url.origin === target.issuer) {
        if (interruptRevocation && url.pathname === '/oauth/revoke') return new Response(null, { status: 503 });
        const body = request.method === 'POST' ? await request.text() : undefined;
        if (url.pathname === '/oauth/token' && new URLSearchParams(body).get('grant_type') === 'refresh_token') {
          refreshExchanges++;
          if (refreshBarrier) {
            refreshBarrier.enter();
            await refreshBarrier.release;
          }
        }
        const response = await sso.dispatchFetch(request.url, {
          method: request.method, headers: request.headers, redirect: 'manual',
          ...(body !== undefined ? { body } : {}),
        });
        if (url.pathname !== '/oauth/token' || !response.ok) return response;
        const tokens = await response.json();
        const { payload } = await jwtVerify(tokens.access_token, publicKey, { issuer: target.issuer, audience: target.registryAudience });
        issuedAccess.set(payload.sub, tokens.access_token);
        if (replaceAudience) {
          tokens.id_token = await new SignJWT({ ...payload, aud: target.registryAudience })
            .setProtectedHeader({ alg: 'RS256', kid }).sign(privateKey);
        } else {
          refreshTokens.set(payload.sub, tokens.refresh_token);
        }
        return Response.json(tokens);
      }
      if (url.origin === registryOrigin) {
        if (rejectRegistryReads && request.method === 'GET') return new Response(null, { status: 401 });
        if (rejectRegistryOnce) { rejectRegistryOnce = false; return new Response(null, { status: 401 }); }
        const { payload } = await jwtVerify(request.headers.get('authorization').slice(7), publicKey, {
          issuer: target.issuer, audience: target.registryAudience,
        });
        registrySubjects.push(payload.sub);
        assert.equal(payload.scope, payload.sub === admin ? 'services:read services:write' : 'services:read');
        assert.deepEqual(payload.roles, payload.sub === admin ? ['domislink:services:admin'] : []);
        return registry.dispatchFetch(request.url, {
          method: request.method, headers: request.headers, redirect: 'manual',
          ...(request.method === 'POST' ? { body: await request.text() } : {}),
        });
      }
      unexpected.push(url.origin);
      return new Response(null, { status: 502 });
    },
  });
  // Inspect the installed, pinned converter rather than assuming the v4 persistence option survives conversion.
  const probe = convertV4MiniflareOptions({ script: 'export default {}', modules: true, d1Databases: { AUTH_DB: 'onelink-local-recovery-db' }, d1Persist: persistentState });
  const paths = (value, prefix = '') => Object.entries(value || {}).flatMap(([key, item]) => {
    const path = prefix ? prefix + '.' + key : key;
    return typeof item === 'object' && item !== null ? paths(item, path) : item === persistentState ? [path] : [];
  });
  const persistencePaths = paths(probe);
  t.diagnostic('Pinned Miniflare persistence paths: ' + JSON.stringify(persistencePaths));
  t.diagnostic('Pinned Miniflare option keys: ' + JSON.stringify(Object.keys(probe)));
  assert.ok(persistencePaths.length, 'Pinned converter did not preserve the requested persistence directory');
  const persistentOptions = convertV4MiniflareOptions({
    script: await bundle('services/onelink-registry/src/staging-auth.mjs'), modules: true,
    d1Databases: { AUTH_DB: 'onelink-local-recovery-db' }, d1Persist: persistentState,
  });
  // Copy only persistence fields from the probe; retain actual Worker bindings and transport.
  for (const path of persistencePaths) {
    const keys = path.split('.');
    let cursor = oneLinkOptions;
    for (const key of keys.slice(0,-1)) cursor = cursor[key] ??= {};
    cursor[keys.at(-1)] = persistentState;
  }
  Object.assign(persistentOptions, oneLinkOptions);
  let oneLink = new Miniflare(persistentOptions);
  t.after(async () => { try { await oneLink.dispose(); } finally { await rm(persistentState, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } });

  const ssoDb = await sso.getD1Database('DB');
  let oneLinkDb = await oneLink.getD1Database('AUTH_DB');
  for (const file of ['0001_identity_users.sql', '0002_oidc_core.sql', '0003_identity_methods.sql', '0004_rate_limits.sql']) {
    await apply(ssoDb, resolve(ssoRoot, 'migrations', file));
  }
  for (const file of ['d1-auth-schema.sql', 'registry-token-schema.sql', 'revocation-recovery-schema.sql']) {
    await apply(oneLinkDb, resolve('shared/onelink', file));
  }
  const identities = new Map();
  for (const subject of [admin, reader, ungranted]) {
    const token = randomBytes(32).toString('base64url');
    const now = new Date();
    const expires = new Date(now.getTime() + 3600_000);
    await ssoDb.batch([
      ssoDb.prepare('INSERT INTO users(id,email,full_name) VALUES(?,?,?)').bind(subject, subject + '@example.invalid', subject),
      ssoDb.prepare('INSERT INTO sso_sessions VALUES(?,?,?,?,?)').bind(subject, digest(token), subject, now.toISOString(), expires.toISOString()),
    ]);
    identities.set(subject, 'dl_sso_session=' + token);
  }

  const register = (subject, change = {}) => sso.dispatchFetch(target.issuer + '/admin/registry/register', {
    ...init, method: 'POST', headers: { origin: target.issuer, 'x-domislink-intent': 'registry', cookie: identities.get(subject), ...change },
  });
  await t.test('dry run and actual local gateway registration are guarded and idempotent', async () => {
    assert.equal((await inspectStagingRegistration(ssoDb, plan)).status, 'audit-schema-pending');
    assert.equal((await register(admin)).status, 403);
    assert.equal(await count(ssoDb, 'sso_clients'), 0);
    await apply(ssoDb, resolve(ssoRoot, 'migrations/0005_registry_registration_audit.sql'));
    const readOnly = await inspectStagingRegistration(ssoDb, plan);
    assert.equal(readOnly.status, 'registration-pending');
    assert.equal(readOnly.executionAuthorized, false);
    assert.equal(readOnly.administratorVerified, false);
    assert.equal(await count(ssoDb, 'sso_clients'), 0);
    assert.equal(await count(ssoDb, 'sso_registry_registration_audit'), 0);
    for (const changed of [
      { execute: true }, { issuer: 'https://sso.domislink.com' }, { requestedRole: 'reader' },
      { databaseId: '00000000-0000-4000-8000-000000000001' }, { callback: oneLinkOrigin + '/' },
      { scopes: ['openid', 'email', 'profile', 'phone'] }, { registryAudience: 'domislink-pay' },
    ]) await assert.rejects(inspectStagingRegistration({ prepare: () => assert.fail('invalid inputs reached storage') }, { ...plan, ...changed }));
    assert.equal((await register(reader)).status, 403);
    assert.equal((await register(ungranted)).status, 403);
    assert.equal((await register(admin, { 'x-domislink-intent': 'other' })).status, 403);
    assert.equal((await register(admin, { origin: oneLinkOrigin })).status, 403);
    const results = await Promise.all([register(admin), register(admin)]);
    for (const res of results) {
      assert.equal(res.status, 200);
      assert.deepEqual(await res.json(), { clientId: client, redirectUri: target.callback, scopes: 'openid profile email' });
    }
    assert.equal(await count(ssoDb, 'sso_clients'), 1);
    assert.equal(await count(ssoDb, 'sso_registry_registration_audit'), 1);
    assert.equal((await inspectStagingRegistration(ssoDb, plan)).status, 'registered-idempotently');
    assert.equal((await inspectStagingRegistration(ssoDb, { ...plan, clientId: 'dl_conflicting' })).status, 'registration-conflict');
  });

  const begin = async subject => {
    const login = await oneLink.dispatchFetch(oneLinkOrigin + '/api/auth/login', init);
    assert.equal(login.status, 302);
    const auth = new URL(login.headers.get('location'));
    assert.equal(auth.origin, target.issuer);
    assert.equal(auth.pathname, '/oauth/authorize');
    assert.equal(auth.searchParams.get('client_id'), client);
    assert.equal(auth.searchParams.get('redirect_uri'), target.callback);
    assert.equal(auth.searchParams.get('scope'), target.scopes.join(' '));
    assert.equal(auth.searchParams.get('code_challenge_method'), 'S256');
    assert.match(auth.searchParams.get('code_challenge'), /^[\w-]{43}$/);
    assert.ok(auth.searchParams.get('nonce'));
    assert.ok(auth.searchParams.get('state'));
    const redirect = await sso.dispatchFetch(auth.href, { ...init, headers: authHeaders(identities.get(subject)) });
    assert.equal(redirect.status, 302);
    const callback = new URL(redirect.headers.get('location'));
    assert.equal(callback.origin + callback.pathname, target.callback);
    return { auth, callback, browser: getCookie(login, '__Host-onelink-tx') };
  };
  const finish = (flow, browser = flow.browser) => oneLink.dispatchFetch(flow.callback.href, { ...init, headers: authHeaders(browser) });
  const session = (cookie, origin = oneLinkOrigin) => oneLink.dispatchFetch(origin + '/api/auth/session', { ...init, headers: authHeaders(cookie) });
  const capability = cookie => oneLink.dispatchFetch(oneLinkOrigin + '/api/registry/services', { ...init, headers: authHeaders(cookie) });
  let adminCookie;
  let readerCookie;

  await t.test('PKCE, exact callback and browser binding fence state and code replay', async () => {
    const adminFlow = await begin(admin);
    const readerFlow = await begin(reader);
    const unregistered = new URL(adminFlow.auth);
    unregistered.searchParams.set('redirect_uri', oneLinkOrigin + '/wrong');
    assert.equal((await sso.dispatchFetch(unregistered.href, { ...init, headers: authHeaders(identities.get(admin)) })).status, 400);
    const badPKCE = await sso.dispatchFetch(target.issuer + '/oauth/token', postForm({
      grant_type: 'authorization_code', client_id: client, redirect_uri: target.callback,
      code: adminFlow.callback.searchParams.get('code'), code_verifier: 'a'.repeat(64),
    }));
    assert.equal(badPKCE.status, 400);
    assert.equal((await finish(adminFlow, readerFlow.browser)).status, 400);
    const outcomes = await Promise.all([finish(adminFlow), finish(adminFlow)]);
    assert.deepEqual(outcomes.map(response => response.status).sort(), [303, 400]);
    adminCookie = getCookie(outcomes.find(response => response.status === 303), '__Host-onelink');
    const readerCallback = await finish(readerFlow);
    assert.equal(readerCallback.status, 303);
    readerCookie = getCookie(readerCallback, '__Host-onelink');
    assert.notEqual(adminCookie, readerCookie);
    assert.equal(await count(oneLinkDb, 'onelink_sessions'), 2);
  });

  await t.test('identity audience and separate Registry grants preserve session isolation', async () => {
    replaceAudience = true;
    try { assert.equal((await finish(await begin(reader))).status, 400); }
    finally { replaceAudience = false; }
    assert.equal((await finish(await begin(ungranted))).status, 400);
    assert.equal(await count(oneLinkDb, 'onelink_sessions'), 2);
    assert.deepEqual(await (await session(adminCookie)).json(), { subject: admin });
    assert.deepEqual(await (await session(readerCookie)).json(), { subject: reader });
    assert.equal((await session(adminCookie, 'https://other.example.invalid')).status, 404);
    assert.equal((await session(adminCookie + '; ' + readerCookie)).status, 401);
    assert.equal((await capability(adminCookie)).status, 200);
    assert.equal((await capability(readerCookie)).status, 200);
    assert.deepEqual(registrySubjects, [admin, reader]);
  });

  await t.test('actual Registry authorizes gateway-issued credentials and persists exactly one audit', async () => {
    const create = (cookie, origin = oneLinkOrigin) => oneLink.dispatchFetch(oneLinkOrigin + '/api/registry/services', {
      method: 'POST', headers: { cookie, origin, 'content-type': 'application/json' },
      body: JSON.stringify({ id: 'three-worker-service', name: 'Three Worker Fixture', category: 'test' }),
    });
    assert.equal((await create(readerCookie)).status, 403);
    assert.equal((await create(adminCookie, target.issuer)).status, 403);
    assert.equal(await count(registryDb, 'services'), 0);
    assert.equal(await create(adminCookie).then(r => r.status), 201);
    assert.equal(await count(registryDb, 'services'), 1);
    assert.equal(await count(registryDb, 'audit_events'), 1);
    assert.equal((await registryDb.prepare('SELECT actor_sub FROM audit_events').first()).actor_sub, admin);
    const detail = await oneLink.dispatchFetch(oneLinkOrigin + '/api/registry/services/three-worker-service', { headers: authHeaders(readerCookie) });
    assert.equal(detail.status, 200);
    assert.equal((await registry.dispatchFetch(registryOrigin + '/v1/services')).status, 401);
    await assert.rejects(() => oneLinkDb.prepare('SELECT * FROM audit_events').all());
    await assert.rejects(() => registryDb.prepare('SELECT * FROM onelink_sessions').all());
    await assert.rejects(() => ssoDb.prepare('SELECT * FROM services').all());
  });

  await t.test('actual Registry rejects invalid cryptographic credentials', async () => {
    const { privateKey: foreignKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const issue = (issuer, audience, expiry, key, scope = 'services:read') =>
      new SignJWT({ scope, roles: [] }).setProtectedHeader({ alg: 'RS256', kid })
        .setIssuer(issuer).setAudience(audience).setSubject(reader).setExpirationTime(expiry).sign(key);
    const call = token => registry.dispatchFetch(registryOrigin + '/v1/services', {
      headers: { authorization: 'Bearer ' + token },
    });
    for (const token of [
      await issue(target.issuer, target.registryAudience, '5m', foreignKey),
      await issue('https://foreign.example.invalid', target.registryAudience, '5m', privateKey),
      await issue(target.issuer, 'foreign-application', '5m', privateKey),
      await issue(target.issuer, target.registryAudience, Math.floor(Date.now()/1000)-60, privateKey),
      'malformed.token.value',
    ]) assert.equal((await call(token)).status, 401);
    assert.equal((await call(await issue(target.issuer, target.registryAudience, '5m', privateKey, 'openid'))).status, 403);
    assert.equal(await count(registryDb, 'services'), 1);
    assert.equal(await count(registryDb, 'audit_events'), 1);
  });

  await t.test('approval authorization and duplicate service writes preserve audit integrity', async () => {
    const request = (cookie, path, method, body) => oneLink.dispatchFetch(oneLinkOrigin + '/api/registry/' + path, {
      method, headers: { cookie, origin: oneLinkOrigin, 'content-type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const approval = { serviceId: 'three-worker-service', clientId: 'dl_fixture', scopes: ['services:read'] };
    assert.equal((await request(readerCookie, 'approvals', 'GET')).status, 403);
    assert.equal((await request(readerCookie, 'approvals', 'POST', approval)).status, 403);
    assert.equal(await count(registryDb, 'integration_approvals'), 0);
    assert.equal((await request(adminCookie, 'services', 'POST', { id: 'three-worker-service', name: 'Duplicate', category: 'test' })).status, 500);
    assert.equal(await count(registryDb, 'services'), 1);
    assert.equal(await count(registryDb, 'audit_events'), 1);
    assert.equal((await request(adminCookie, 'approvals', 'POST', approval)).status, 201);
    assert.equal((await request(adminCookie, 'approvals', 'GET')).status, 200);
    assert.equal(await count(registryDb, 'integration_approvals'), 1);
    assert.equal(await count(registryDb, 'audit_events'), 2);
  });

  await t.test('safe read rotates real gateway credentials after Registry rejection', async () => {
    const old = refreshTokens.get(reader);
    const access = issuedAccess.get(reader);
    const before = refreshExchanges;
    rejectRegistryOnce = true;
    assert.equal((await capability(readerCookie)).status, 200);
    assert.equal(refreshExchanges, before + 1);
    assert.notEqual(refreshTokens.get(reader), old);
    assert.notEqual(issuedAccess.get(reader), access);
    const replay = await sso.dispatchFetch(target.issuer + '/oauth/token', postForm({
      grant_type: 'refresh_token', client_id: client, refresh_token: old,
    }));
    assert.equal(replay.status, 400);
    assert.equal((await session(adminCookie)).status, 200);
  });

  await t.test('interrupted gateway revocation persists encrypted recovery and closes local session', async () => {
    interruptRevocation = true;
    try {
      const response = await oneLink.dispatchFetch(oneLinkOrigin + '/api/auth/logout', {
        method: 'POST', headers: { origin: oneLinkOrigin, cookie: readerCookie },
      });
      assert.equal(response.status, 502);
      assert.equal((await session(readerCookie)).status, 401);
      assert.equal((await capability(readerCookie)).status, 401);
      const row = await oneLinkDb.prepare('SELECT sealed FROM onelink_revocations').first();
      assert.ok(row);
      assert.ok(!row.sealed.includes(refreshTokens.get(reader)));
      assert.ok(!row.sealed.includes(issuedAccess.get(reader)));
      assert.equal((await session(adminCookie)).status, 200);
    } finally { interruptRevocation = false; }
    const fresh = await finish(await begin(reader));
    assert.equal(fresh.status, 303);
    readerCookie = getCookie(fresh, '__Host-onelink');
  });

  await t.test('scheduled recovery drains due encrypted records through actual gateway', async () => {
    assert.equal(await count(oneLinkDb, 'onelink_revocations'), 1);
    const pendingBefore = await oneLinkDb.prepare('SELECT id,sealed,attempts,due_at FROM onelink_revocations').first();
    assert.ok(pendingBefore.sealed);
    await oneLink.dispose();
    oneLink = new Miniflare(persistentOptions);
    oneLinkDb = await oneLink.getD1Database('AUTH_DB');
    assert.deepEqual(await oneLinkDb.prepare('SELECT id,sealed,attempts,due_at FROM onelink_revocations').first(), pendingBefore);
    assert.equal((await session(readerCookie)).status, 200);
    assert.equal((await session(adminCookie)).status, 200);
    await oneLinkDb.prepare('UPDATE onelink_revocations SET due_at=?').bind(Date.now()-1000).run();
    const worker = await oneLink.getWorker();
    const result = await worker.scheduled({ cron: '* * * * *', scheduledTime: Date.now() });
    assert.equal(result.outcome, 'ok');
    assert.equal(await count(oneLinkDb, 'onelink_revocations'), 0);
    assert.equal((await session(readerCookie)).status, 200);
    assert.equal((await session(adminCookie)).status, 200);
  });

  await t.test('scheduled recovery enforces backoff, exclusive claims and five-attempt exhaustion', async () => {
    const fresh = await finish(await begin(reader));
    assert.equal(fresh.status, 303);
    const retryCookie = getCookie(fresh, '__Host-onelink');
    interruptRevocation = true;
    try {
      const logout = await oneLink.dispatchFetch(oneLinkOrigin + '/api/auth/logout', {
        method: 'POST', headers: { origin: oneLinkOrigin, cookie: retryCookie },
      });
      assert.equal(logout.status, 502);
      const worker = await oneLink.getWorker();
      const tick = () => worker.scheduled({ cron: '* * * * *', scheduledTime: Date.now() });
      const row = () => oneLinkDb.prepare('SELECT id,sealed,attempts,due_at FROM onelink_revocations').first();
      const original = await row();
      assert.equal(original.attempts, 0);
      for (let attempt = 0; attempt < 5; attempt++) {
        await oneLinkDb.prepare('UPDATE onelink_revocations SET due_at=? WHERE id=?').bind(Date.now()-1000, original.id).run();
        const before = Date.now();
        const results = await Promise.all([tick(), tick()]);
        assert.ok(results.every(result => result.outcome === 'ok'));
        const current = await row();
        assert.equal(current.attempts, attempt + 1);
        assert.equal(current.sealed, original.sealed);
        assert.ok(current.due_at >= before + 60000 * 2 ** attempt);
        await tick();
        assert.deepEqual(await row(), current);
      }
      await oneLinkDb.prepare('UPDATE onelink_revocations SET due_at=? WHERE id=?').bind(Date.now()-1000, original.id).run();
      const exhausted = await row();
      interruptRevocation = false;
      await tick();
      assert.deepEqual(await row(), exhausted);
      assert.equal((await session(retryCookie)).status, 401);
      assert.equal((await session(adminCookie)).status, 200);
      // Remove only this exhausted synthetic fixture so later tests remain independent.
      await oneLinkDb.prepare('DELETE FROM onelink_revocations WHERE id=? AND attempts=5').bind(original.id).run();
    } finally { interruptRevocation = false; }
  });

  await t.test('mutation rejected by Registry is not automatically retried after refresh', async () => {
    const before = refreshExchanges;
    const audits = await count(registryDb, 'audit_events');
    const services = await count(registryDb, 'services');
    const request = () => oneLink.dispatchFetch(oneLinkOrigin + '/api/registry/services', {
      method: 'POST', headers: { cookie: adminCookie, origin: oneLinkOrigin, 'content-type': 'application/json' },
      body: JSON.stringify({ id: 'explicit-retry-service', name: 'Explicit Retry', category: 'test' }),
    });
    rejectRegistryOnce = true;
    assert.equal((await request()).status, 401);
    assert.equal(refreshExchanges, before + 1);
    assert.equal(await count(registryDb, 'services'), services);
    assert.equal(await count(registryDb, 'audit_events'), audits);
    assert.equal((await request()).status, 201);
    assert.equal(await count(registryDb, 'services'), services + 1);
    assert.equal(await count(registryDb, 'audit_events'), audits + 1);
  });

  await t.test('concurrent reads cannot exchange the same refresh credential twice', async () => {
    let enter, release;
    const entered = new Promise(resolve => { enter = resolve; });
    const released = new Promise(resolve => { release = resolve; });
    refreshBarrier = { enter, release: released };
    const before = refreshExchanges;
    rejectRegistryReads = true;
    const first = capability(readerCookie);
    let second;
    try {
      await Promise.race([entered, new Promise((_, reject) => { const timer = setTimeout(() => reject(new Error('Refresh barrier timeout')), 5000); timer.unref(); })]);
      second = await capability(readerCookie);
      assert.equal(second.status, 409);
      assert.equal(refreshExchanges, before + 1);
    } finally {
      rejectRegistryReads = false;
      refreshBarrier = undefined;
      release();
      const result = await first;
      assert.equal(result.status, 200);
    }
    assert.equal((await session(adminCookie)).status, 200);
  });

  await t.test('concurrent logout cannot resurrect a session during refresh', async () => {
    const fresh = await finish(await begin(reader));
    assert.equal(fresh.status, 303);
    const raceCookie = getCookie(fresh, '__Host-onelink');
    let enter, release;
    const entered = new Promise(resolve => { enter = resolve; });
    const released = new Promise(resolve => { release = resolve; });
    refreshBarrier = { enter, release: released };
    rejectRegistryOnce = true;
    const pending = capability(raceCookie);
    try {
      await Promise.race([entered, new Promise((_, reject) => { const timer = setTimeout(() => reject(new Error('Logout barrier timeout')), 5000); timer.unref(); })]);
      const logout = await oneLink.dispatchFetch(oneLinkOrigin + '/api/auth/logout', {
        method: 'POST', headers: { origin: oneLinkOrigin, cookie: raceCookie },
      });
      assert.equal(logout.status, 204);
      assert.equal((await session(raceCookie)).status, 401);
    } finally {
      refreshBarrier = undefined;
      release();
      const result = await pending;
      assert.equal(result.status, 401);
    }
    assert.equal((await capability(raceCookie)).status, 401);
    assert.equal((await session(adminCookie)).status, 200);
    assert.equal(await count(oneLinkDb, 'onelink_revocations'), 0);
  });

  await t.test('same-origin logout ends the local session and revokes the gateway refresh credential', async () => {
    const logout = origin => oneLink.dispatchFetch(oneLinkOrigin + '/api/auth/logout', {
      ...init, method: 'POST', headers: { origin, cookie: adminCookie },
    });
    assert.equal((await logout(target.issuer)).status, 403);
    assert.equal((await session(adminCookie)).status, 200);
    const revoked = await logout(oneLinkOrigin);
    assert.equal(revoked.status, 204);
    assert.match(revoked.headers.get('set-cookie'), /Max-Age=0/);
    assert.equal((await session(adminCookie)).status, 401);
    assert.equal((await capability(adminCookie)).status, 401);
    assert.equal((await session(readerCookie)).status, 200);
    assert.equal(await count(oneLinkDb, 'onelink_revocations'), 0);
    const attempt = await sso.dispatchFetch(target.issuer + '/oauth/token', postForm({
      grant_type: 'refresh_token', client_id: client, refresh_token: refreshTokens.get(admin),
    }));
    assert.equal(attempt.status, 400);
    assert.deepEqual(unexpected, []);
  });
});
