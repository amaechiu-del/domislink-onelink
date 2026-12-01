import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  loadSourceManifest,
  verifyCentralSsoSource
} from '../scripts/verify-unified-source.mjs';

const manifest = loadSourceManifest();

const workflow = readFileSync(
  new URL(
    '../.github/workflows/onelink-contract.yml',
    import.meta.url
  ),
  'utf8'
);

test('manifest identifies accepted Central SSO', () => {
  assert.equal(
    manifest.centralSso.commit,
    '33b7de0ad96dec0540e3ab2e84d97e4353f4c26c'
  );
  assert.equal(manifest.centralSso.ciRun, 46638727722);
});

test('authentication baseline remains independent', () => {
  assert.equal(
    manifest.centralSso.authenticationBaseline,
    'aa855ca674f6f50a5752fe0c127e52c0ba159d1d'
  );
  assert.notEqual(
    manifest.centralSso.commit,
    manifest.centralSso.authenticationBaseline
  );
});

test('manifest never authorizes remote execution', () => {
  assert.deepEqual(manifest.authorization, {
    productionDeployment: false,
    remoteMigration: false,
    resourceProvisioning: false,
    paidInfrastructure: false
  });
});

test('CI contains pinned Central SSO identifiers', () => {
  for (const value of [
    manifest.centralSso.repository,
    manifest.centralSso.commit,
    manifest.centralSso.authenticationBaseline,
    manifest.centralSso.lockfileSha256
  ]) {
    assert.ok(workflow.includes(value), value);
  }
});

test('CI contains pinned Registry identifiers', () => {
  for (const value of [
    manifest.servicesRegistry.repository,
    manifest.servicesRegistry.commit,
    manifest.servicesRegistry.lockfileSha256,
    manifest.servicesRegistry.migrationBlob
  ]) {
    assert.ok(workflow.includes(value), value);
  }
});

test('CI contains approved OneLink lockfile hash', () => {
  assert.ok(
    workflow.includes(manifest.oneLink.lockfileSha256)
  );
});

test('unapproved SSO commit fails before repository access', () => {
  assert.throws(
    () => verifyCentralSsoSource('.', '0'.repeat(40)),
    /differs from approved manifest/
  );
});

test('CI retains credential and execution safeguards', () => {
  assert.match(workflow, /persist-credentials:\s*false/);
  assert.match(workflow, /contents:\s*read/);
  assert.match(workflow, /CLOUDFLARE_API_TOKEN:\s*''/);
  assert.match(workflow, /CLOUDFLARE_ACCOUNT_ID:\s*''/);
  assert.doesNotMatch(workflow, /wrangler\s+deploy/);
  assert.doesNotMatch(workflow, /--remote\b/);
});
