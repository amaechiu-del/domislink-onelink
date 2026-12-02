import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { verifyLockfile } from './verify-lockfile.mjs';

export function loadSourceManifest() {
  const manifest = JSON.parse(
    readFileSync(
      new URL(
        '../docs/e04-unified-source-manifest.json',
        import.meta.url
      ),
      'utf8'
    ).replace(/^\uFEFF/, '')
  );

  assert.equal(manifest.schemaVersion, 1);
  assert.equal(manifest.environment, 'local-acceptance');

  assert.deepEqual(manifest.authorization, {
    productionDeployment: false,
    remoteMigration: false,
    resourceProvisioning: false,
    paidInfrastructure: false
  });

  const repositories = {
    centralSso: 'amaechiu-del/domislink-sso',
    servicesRegistry: 'amaechiu-del/domislink-services-registry',
    oneLink: 'amaechiu-del/domislink-onelink'
  };

  for (const [key, repository] of Object.entries(repositories)) {
    assert.equal(manifest[key].repository, repository);
    assert.match(manifest[key].lockfileSha256, /^[a-f0-9]{64}$/);
  }

  for (const sha of [
    manifest.centralSso.commit,
    manifest.centralSso.authenticationBaseline,
    manifest.servicesRegistry.commit,
    manifest.servicesRegistry.migrationBlob,
    manifest.oneLink.runtimeParent,
    manifest.oneLink.integrationParent
  ]) {
    assert.match(sha, /^[a-f0-9]{40}$/);
  }

  return manifest;
}

export function verifyCentralSsoSource(directory, requestedCommit) {
  const manifest = loadSourceManifest();
  const source = manifest.centralSso;
  const root = resolve(directory);

  assert.equal(
    requestedCommit || source.commit,
    source.commit,
    'Requested SSO commit differs from approved manifest'
  );

  const git = args => execFileSync(
    'git', ['-C', root, ...args],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
  ).trim();

  assert.equal(
    git(['rev-parse', 'HEAD']),
    source.commit,
    'Central SSO HEAD mismatch'
  );

  verifyLockfile(
    root,
    source.lockfileSha256,
    source.commit
  );

  assert.equal(
    git(['status', '--porcelain', '--untracked-files=all', '--', '.', ':(exclude)package-lock.json']),
    '',
    'Central SSO source is not clean'
  );

  git([
    'diff', '--exit-code',
    source.authenticationBaseline,
    source.commit,
    '--',
    'recovered',
    'migrations',
    'recovery.ts',
    'security.ts',
    'sms.ts'
  ]);

  return {
    root,
    commit: source.commit,
    authenticationBaseline: source.authenticationBaseline,
    ciRun: source.ciRun,
    executionAuthorized: false
  };
}
