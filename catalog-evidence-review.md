# Reviewer-only catalog evidence

Source: `frontend/src/data/approved-public-catalog.json`

| State | Apps | Required evidence |
|---|---:|---|
| Active | 0 | Approved owner, canonical route, public classification, HTTPS host and evidence reference |
| Pending | 4 | Owner decision, route decision and public/private classification |
| Rejected | 0 | Rejection reason and remediation |

Aliases active: 0  
Aliases pending/unverified: 2

Pending apps remain report-only and are not rendered as public clickable cards or redirect targets.
