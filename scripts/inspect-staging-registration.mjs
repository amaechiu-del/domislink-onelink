import { validateBootstrapPlan } from '../shared/onelink/staging-plan-validation.mjs';

export const stagingRegistrationTarget = Object.freeze({
  worker: 'domislink-sso-registry-staging',
  database: 'domislink-sso-registry-staging-db',
  databaseId: 'a9fbade6-42b8-45b8-9afd-0c6558a4261d',
  issuer: 'https://domislink-sso-registry-staging.amaechi-u.workers.dev',
  callback: 'https://domislink-onelink-staging.amaechi-u.workers.dev/api/auth/callback',
  scopes: Object.freeze(['openid', 'profile', 'email']),
  registryAudience: 'domislink-central-services-registry',
  referenceCandidate: 'aa855ca674f6f50a5752fe0c127e52c0ba159d1d',
});

const report = status => ({
  status,
  mode: 'dry-run',
  administratorVerified: false,
  registrationAuthorized: false,
  executionAuthorized: false,
});

/**
 * Read registration prerequisites for an already identified staging D1
 * binding. This helper never calls the registration endpoint.
 */
export async function inspectStagingRegistration(db, plan) {
  validateBootstrapPlan(plan);
  const target = stagingRegistrationTarget;
  if (plan.mode !== 'dry-run' || plan.worker !== target.worker || plan.database !== target.database ||
      plan.databaseId !== target.databaseId || plan.issuer !== target.issuer ||
      plan.registryAudience !== target.registryAudience || plan.requestedRole !== 'admin' ||
      plan.callback !== target.callback || plan.scopes.join(' ') !== target.scopes.join(' ')) {
    throw new Error('Registration plan does not match the reviewed staging target');
  }

  const schema = await db.prepare(
    "SELECT name FROM sqlite_schema WHERE type='table' AND name IN ('sso_clients','sso_registry_registration_audit')"
  ).all();
  const tables = new Set(schema.results.map(row => row.name));
  if (!tables.has('sso_clients')) throw new Error('Expected staging identity schema is missing');
  if (!tables.has('sso_registry_registration_audit')) return report('audit-schema-pending');

  const [clients, audit] = await db.batch([
    db.prepare(`
      SELECT client_id,redirect_uris,allowed_scopes,enabled
      FROM sso_clients
      WHERE client_id=? OR EXISTS(
        SELECT 1 FROM json_each(CASE WHEN json_valid(redirect_uris) THEN redirect_uris ELSE '[]' END)
        WHERE value=?
      )
      LIMIT 2
    `).bind(plan.clientId, target.callback),
    db.prepare(`
      SELECT count(*) AS total, count(CASE WHEN action='register' THEN 1 END) AS registrations
      FROM sso_registry_registration_audit WHERE client_id=?
    `).bind(plan.clientId),
  ]);
  const rows = clients.results;
  const [events] = audit.results;
  if (!rows.length && events.total === 0) return report('registration-pending');
  if (rows.length !== 1 || events.total !== 1 || events.registrations !== 1) return report('registration-conflict');

  const [client] = rows;
  const matches = client.client_id === plan.clientId && client.enabled === 1 &&
    client.redirect_uris === JSON.stringify([target.callback]) &&
    client.allowed_scopes === target.scopes.join(' ');
  return report(matches ? 'registered-idempotently' : 'registration-conflict');
}
