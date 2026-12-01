import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export function verifyLockfile(
  directory,
  expected,
  expectedCommit
) {
  assert.ok(directory, 'Repository directory required');
  assert.match(
    expected || '',
    /^[a-f0-9]{64}$/i,
    'Invalid SHA256'
  );

  const root = resolve(directory);

  const git = args => execFileSync(
    'git', ['-C', root, ...args],
    { maxBuffer: 20 * 1024 * 1024 }
  );

  const sha256 = bytes => createHash('sha256')
    .update(bytes).digest('hex');

  const head = git(['rev-parse', 'HEAD'])
    .toString().trim();

  if (expectedCommit) {
    assert.equal(
      head,
      expectedCommit,
      'Unexpected repository commit'
    );
  }

  const committed = git([
    'show', 'HEAD:package-lock.json'
  ]);

  assert.equal(
    sha256(committed),
    expected.toLowerCase(),
    'Committed lockfile integrity mismatch'
  );

  const staged = git([
    'show', ':package-lock.json'
  ]);

  assert.ok(
    staged.equals(committed),
    'Staged lockfile integrity mismatch'
  );

  const path = resolve(root, 'package-lock.json');
  const working = readFileSync(path);

  let normalized = false;

  if (!working.equals(committed)) {
    const canonical = Buffer.from(
      working.toString('utf8').replace(/\r\n/g, '\n')
    );

    assert.ok(
      canonical.equals(committed),
      'Working lockfile contains substantive modifications'
    );

    writeFileSync(path, committed);
    normalized = true;
  }

  assert.equal(
    sha256(readFileSync(path)),
    expected.toLowerCase()
  );

  return {
    commit: head,
    sha256: expected.toLowerCase(),
    normalized
  };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(
    resolve(process.argv[1])
  ).href
) {
  const result = verifyLockfile(
    ...process.argv.slice(2)
  );

  console.log('PASS: Verified lockfile integrity');
  console.log('Commit: ' + result.commit);
  console.log('SHA256: ' + result.sha256);
  console.log('Staged index: verified');
  console.log('Line endings normalized: ' + result.normalized);
}
