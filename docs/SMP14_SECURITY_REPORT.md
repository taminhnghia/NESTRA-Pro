# SMP 14 Security Report

- **Secret Hygiene:** `dist/` scanned — zero real secret values (`sk-live-`, `AIza...`, `eyJ...`, DB connection URIs). Only env var *names* appear in Admin Service Setup Center V4 docs.
- **Auth & Fail-Closed:** `/api/v1/auth`, `/api/v1/resource`, `/api/v1/commands`, `/api/v1/payments/intents`, `/api/v1/bi`, `/api/v1/saas`, `/api/v1/jobs`, `/api/v1/diagnostics` all fail closed (`503`/`401`) when unconfigured or unauthenticated.
- **Immutable Financial Integrity:** Generic CRUD `PATCH` and `DELETE` reject immutable/transactional resources (`payments`, `ledger_entries`, `audit_logs`, `deposits`, `broker_commissions`, `owner_settlements`, `minimart_orders`) with HTTP `405`.
- **Cross-Org Isolation:** Verified `Org B` cannot `GET /:id`, `PATCH`, or `DELETE` `Org A` records (`404`). All SQL uses parameterized placeholders (`$1`, `$2`, ...).
- **Optimistic Concurrency:** Stale `expectedRevision` on `PATCH` returns HTTP `409 REVISION_CONFLICT`.
- **SSRF Protection:** PayOS provider client enforces HTTPS + `api-merchant.payos.vn` allowlist.
- **Biometric & Access Safety:** Zero raw biometric templates stored; no auto-lock or utility cut-off for overdue rent.
