import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  mkdtempSync,
  writeFileSync,
  readFileSync,
  rmSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  verifyLockfile
} from '../scripts/verify-lockfile.mjs';

function fixture(t) {
  const root = mkdtempSync(
    join(tmpdir(), 'onelink-lockfile-')
  );

  t.after(() => rmSync(root, {
    recursive: true,
    force: true
  }));

  const git = args => execFileSync(
    'git', ['-C', root, ...args],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  git(['init']);
  git(['config', 'user.name', 'Local Test']);
  git(['config', 'user.email', 'fixture@example.invalid']);
  git(['config', 'core.autocrlf', 'false']);
  git(['config', 'commit.gpgsign', 'false']);

  const path = join(root, 'package-lock.json');
  const original = '{\n  "lockfileVersion": 3\n}\n';

  writeFileSync(path, original);

  git(['add', 'package-lock.json']);
  git(['commit', '-m', 'Synthetic fixture']);

  const commit = git(['rev-parse', 'HEAD'])
    .toString().trim();

  const hash = createHash('sha256')
    .update(original).digest('hex');

  return {
    root, path, original, commit, hash, git
  };
}

test('accepts exact committed and staged lockfile', t => {
  const f = fixture(t);

  const result = verifyLockfile(
    f.root, f.hash, f.commit
  );

  assert.equal(result.normalized, false);
  assert.equal(result.sha256, f.hash);
});

test('normalizes harmless CRLF differences', t => {
  const f = fixture(t);

  writeFileSync(
    f.path,
    f.original.replace(/\n/g, '\r\n')
  );

  assert.equal(
    verifyLockfile(
      f.root, f.hash, f.commit
    ).normalized,
    true
  );

  assert.equal(
    readFileSync(f.path, 'utf8'),
    f.original
  );
});

test('rejects substantive working-copy changes', t => {
  const f = fixture(t);

  writeFileSync(f.path, '{"modified":true}\n');

  assert.throws(
    () => verifyLockfile(f.root, f.hash, f.commit),
    /substantive modifications/
  );

  assert.equal(
    readFileSync(f.path, 'utf8'),
    '{"modified":true}\n'
  );
});

test('rejects staged lockfile changes', t => {
  const f = fixture(t);

  writeFileSync(f.path, '{"modified":true}\n');
  f.git(['add', 'package-lock.json']);

  writeFileSync(f.path, f.original);

  assert.throws(
    () => verifyLockfile(f.root, f.hash, f.commit),
    /Staged lockfile integrity mismatch/
  );
});

test('rejects incorrect committed hash', t => {
  const f = fixture(t);

  assert.throws(
    () => verifyLockfile(
      f.root, '0'.repeat(64), f.commit
    ),
    /Committed lockfile integrity mismatch/
  );
});

test('rejects incorrect repository commit', t => {
  const f = fixture(t);

  assert.throws(
    () => verifyLockfile(
      f.root, f.hash, '0'.repeat(40)
    ),
    /Unexpected repository commit/
  );
});

test('rejects malformed SHA256', t => {
  const f = fixture(t);

  assert.throws(
    () => verifyLockfile(f.root, 'invalid'),
    /Invalid SHA256/
  );
});

test('rejects missing repository directory', () => {
  assert.throws(
    () => verifyLockfile(),
    /Repository directory required/
  );
});
