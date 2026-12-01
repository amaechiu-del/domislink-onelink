# OneLink local acceptance

Observed November 30, 2026 on branch `review/global-rapid-onelink` in the OneLink repository. Implementation under test was `1bba41f0a4cd7532320fbb15606c61400f925d8a`, based on `24e82b893758a7ca438f6737c116404af8cfe116`.

| Milestone | Local verification | State |
|---|---|---|
| CE-06B.1 | The portal recovery link and staging Worker route hand recovery to the configured Central SSO authority. Runtime GET and HEAD return the same fixed target, omit caller fields and cookies, suppress referrers, and avoid account-table reads. POST and foreign origin requests are rejected. | Accepted locally |
| CE-06B.2 | Central SSO resolved only an active verified recipient, returned the same generic initiation behavior for all account states, sent once across concurrent starts, consumed the OTP once across concurrent resets, rejected replay, and revoked the existing session. | Accepted locally |
| CE-09B dependency | The OneLink Worker uses its existing signed session and encrypted token vault to reach the Registry Worker with the validated filters. Tests cover scope denial, rejection of upstream redirects, and separate D1 bindings. | Accepted locally |
| Hub G5 app integration | The optional Engineering Hub binding carries only dashboard and versioned API requests on the configured staging origin. Local workerd verified that unknown origins and neighboring paths fail closed and that session handling stays within OneLink. | Local mount verified |

| Command | Exit | Result |
|---|---:|---|
| `node --test tests/onelink-integration.test.mjs tests/onelink-registry-worker.test.mjs tests/onelink-staging-plan.test.mjs tests/onelink-authenticated-evidence.test.mjs tests/onelink-evidence-signature.test.mjs tests/onelink-trust-registry.test.mjs tests/onelink-bootstrap-readiness.test.mjs tests/onelink-infrastructure-plan.test.mjs tests/onelink-infrastructure-templates.test.mjs` | 0 | 73 passed. Contract and native SQLite suite. |
| `node --test tests/recovery-local-d1.mjs tests/trust-checkpoint-local.mjs tests/onelink-recovery-navigation-local.mjs tests/registry-capabilities-cross-service.mjs` | 0 | 5 passed. Local workerd, D1 and pinned two-Worker Registry acceptance. |
| `node --test tests/email-worker.test.mjs` in Central SSO at `dfab11cbfdd7c6f15d50a24b2a48f0cf7d92245a` | 0 | 6 passed in an independent local rerun. One case exercises central recovery through the Worker and D1 with a synthetic email provider. |
| `npm run build --prefix frontend` | 0 | Vite 5.4.21 emitted the portal and services pages. The built portal includes the Central SSO recovery link. |

The first two-Worker run surfaced workerd rejecting outbound `redirect: 'error'`. The staging OIDC, revocation and Registry paths now request manual redirects and reject them before they can be followed. The successful two-Worker case used Registry commit `aa2a3680de03d5e6621bb991d388c4081cc2916d`. The fixture defaults to the adjacent `rapid-registry` worktree and accepts an alternate local checkout through `REGISTRY_REVIEW_ROOT`. Its source and migrations are checked against the pinned commit.

Git blobs were `98a9f67ef5712ecea00258cda10ddf37e11bd890` (Worker entry point), `48d93087dc04b2af37bd5bc2f86e2006c65f527e` (staging routes), `dbb4939536521635c42309bf1533f12fa50ecbf7` (Registry forwarding), `e78b65476da925c8738b732d2729c0adae20d405` (portal) and `8ab8326120bfc9e1961461d54b0b3855ec93b598` (local recovery and Hub mount test).

The exact SSO recovery source and test blobs were `defef1bb015826df7998996e61ee6d0e3ac60284` and `44389b6d0ef289c9e18d5be5b492d52e09ebc82d`. The staged OneLink handoff and SSO password reset were exercised in their respective local Worker fixtures. Live email delivery and a hosted browser journey remain unverified.

Windows, Node.js 24.22.2, pinned Wrangler 4.169.0, synthetic D1 data and mocked or local upstream services. The existing hosted CI and signed live issuer still require staging evidence. Hub forwarding used a local fixture service binding. The original hosted workflow retains its separately pinned Registry fixture. Remote deployment, migration, and release remain approval gates.

## Phase 2 local staging acceptance

On December 1, 2026, the OneLink review implementation `9737dbcc58cd5a181fa63b78b5e94f55847cc0ed` passed the following on Windows and Node 24.22.2.

| Command | Exit | Observed result |
|---|---:|---|
| `npm run build --prefix frontend` | 0 | Vite emitted the existing Control Centre with the same-origin Hub link and bundled scripts and style. |
| `node --test tests/onelink-*.test.mjs tests/central-services-control.test.mjs` | 0 | 76 passed, including native SQLite contract checks and public preview safety. |
| `node --test tests/recovery-local-d1.mjs tests/trust-checkpoint-local.mjs tests/onelink-recovery-navigation-local.mjs tests/registry-capabilities-cross-service.mjs tests/control-centre-local.mjs` | 0 | 6 passed in local workerd and D1. |

The new Control Centre fixture served the Vite page and each built browser asset through the OneLink staging Worker. It verified exact staging origin and method restrictions, no cookie forwarded to the static asset binding, anonymous session rejection, no-store session response, and a same-origin Hub link advertised to an authenticated reader. The link publishes no tenant or project information. The Hub owns project authorization. Registry ran its exact pinned integration Worker in a separate D1 database. Its broader `npm test` run passed 14 of 14, including an AI Studio synthetic assignment under the existing `ai` capability at Registry commit `38f93553ebf3e97c90adae80c31d3dcd7fefbcf4`.

OneLink source blobs were `bc4eb2d9b66216f4743a4f1ab70be3abea2cb1bf` for the staging entry point, `8ed3b14104ac915037a258f85f7dcd339ab76f53` for the new fixture, and `dec4e4d02e8572b5dfd363be9e10e8af343897bb` for the hosted review workflow. The workflow is limited to the exact review branch with contents-read credentials. It uses local D1 and the pinned public Registry candidate.

A hosted staging exercise still requires the approved OneLink identity D1, pristine staging host and callback, the optional `ONELINK_ASSETS` and `ENGINEERING_HUB` bindings, and the Hub's reciprocal `IDENTITY` binding to OneLink. Registry's test credentials were minted locally. The special Central SSO Registry client at `aa855ca` issues the separate audience and Registry scopes only with staging configuration and operator grants. Hosted tokens, bindings, project isolation, and browser offline and R2 behavior require their corresponding environment evidence. The local Control Centre tests used a Hub fixture for navigation. No hosted run had been observed at this point.
