# OneLink approval packet

Current release state: **blocked**

Included evidence:
- public-app inventory;
- Central Registry approval states;
- alias and redirect matrix;
- local release evidence;
- hosted-preview readiness;
- privacy/security policy;
- performance budget.

Allowed transitions:

| From | To | Required |
|---|---|---|
| blocked | preview-only | explicit approver, reason, timestamp and Registry approval |
| preview-only | ready-after-hosted-verification | hosted HTTPS acceptance, explicit approver, reason and timestamp |

No transition is active. Aliases remain unverified, redirects remain simulated, SSO remains disabled and Central Pay remains private.
