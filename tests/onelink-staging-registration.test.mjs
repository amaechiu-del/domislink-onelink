import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { inspectStagingRegistration, stagingRegistrationTarget as target } from '../scripts/inspect-staging-registration.mjs';

const plan = {
  mode: 'dry-run', environment: 'staging', execute: false, administratorVerified: false,
  registrationAuthorized: false, candidate: target.referenceCandidate, worker: target.worker, database: target.database,
  databaseId: target.databaseId, issuer: target.issuer, registryAudience: target.registryAudience, requestedRole: 'admin',
  callback: target.callback, scopes: target.scopes, clientId: 'dl_plan_example', subject: 'test-operator',
};

test('registration inspection is read-only and handles exact, pending and conflicting records', async t => {
  const native = new DatabaseSync(':memory:');
  t.after(() => native.close());
  native.exec('CREATE TABLE sso_clients(client_id TEXT, redirect_uris TEXT, allowed_scopes TEXT, enabled INTEGER)');
  const adapter = {
    prepare(sql) {
      assert.match(sql.trim(), /^SELECT\b/);
      const statement = native.prepare(sql);
      const values = [];
      return {
        bind(...input) { values.push(...input); return this; },
        first: async () => statement.get(...values),
        all: async () => ({ results: statement.all(...values) }),
      };
    },
    batch: statements => Promise.all(statements.map(statement => statement.all())),
  };

  native.exec('PRAGMA query_only=ON');
  assert.equal((await inspectStagingRegistration(adapter, plan)).status, 'audit-schema-pending');
  native.exec('PRAGMA query_only=OFF');
  native.exec('CREATE TABLE sso_registry_registration_audit(client_id TEXT, action TEXT)');
  const initial = await inspectStagingRegistration(adapter, plan);
  assert.deepEqual(initial, {
    status: 'registration-pending', mode: 'dry-run', administratorVerified: false,
    registrationAuthorized: false, executionAuthorized: false,
  });
  native.prepare('INSERT INTO sso_clients VALUES(?,?,?,1)').run(plan.clientId, JSON.stringify([plan.callback]), plan.scopes.join(' '));
  assert.equal((await inspectStagingRegistration(adapter, plan)).status, 'registration-conflict');
  native.prepare("INSERT INTO sso_registry_registration_audit VALUES(?,'register')").run(plan.clientId);
  native.exec('PRAGMA query_only=ON');
  assert.equal((await inspectStagingRegistration(adapter, plan)).status, 'registered-idempotently');
  assert.equal((await inspectStagingRegistration(adapter, { ...plan, clientId: 'dl_other_plan' })).status, 'registration-conflict');
  for (const override of [{ execute: true }, { requestedRole: 'reader' }, { issuer: 'https://sso.domislink.com' }, { registrationAuthorized: true }]) {
    await assert.rejects(inspectStagingRegistration(adapter, { ...plan, ...override }));
  }
});
