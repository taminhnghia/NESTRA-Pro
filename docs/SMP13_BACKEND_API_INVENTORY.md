# SMP 13 — Backend API Inventory (11 Vercel Serverless Functions)

Fits within Vercel Hobby plan (<= 12 Serverless Functions) and mirrored identically on Express (`server.ts`).

| # | Route | Methods | Auth | Storage / Behavior |
| --- | --- | --- | --- | --- |
| 1 | `/api/health` | `GET` | Public | Minimal version/status JSON (`zero secrets`) |
| 2 | `/api/v1/diagnostics` | `GET` | `Bearer NESTRA_ADMIN_DIAGNOSTICS_TOKEN` | Env presence (`CONFIGURED` only), fail-closed `503`/`401` |
| 3 | `/api/v1/auth` | `GET` | `Bearer <Supabase JWT>` | Verifies JWT via `jose`, returns DB `organization_memberships` |
| 4 | `/api/v1/resource?resource=<name>` | `GET`, `POST` | `Bearer <Supabase JWT>` | 27 org-isolated PostgreSQL collections (pagination, search, sort, RBAC, quota, audit) |
| 5 | `/api/v1/payments/intents` | `POST` | `Bearer <Supabase JWT>` | Creates durable `payment_intents` row mapped to invoice (`order_code` BIGINT) |
| 6 | `/api/v1/webhooks/payos` | `POST` | Official sorted-key HMAC-SHA256 | Durable `webhook_inbox` + exact VND check + ACID reconciliation |
| 7 | `/api/v1/connect/events` | `POST` | Timestamped HMAC-SHA256 | Durable `webhook_inbox` + `replay_nonces` + `connect_sync_logs` + `background_jobs` |
| 8 | `/api/v1/storage/validate-upload` | `POST` | Policy endpoint | MIME/size/path-traversal validator (`PUBLIC_CDN` vs `PRIVATE_SIGNED`) |
| 9 | `/api/v1/bi?period=YYYY-MM` | `GET` | `Bearer <Supabase JWT>` | Real SQL portfolio aggregations reconciled to `ledger_entries` |
| 10 | `/api/v1/saas` | `GET` | `Bearer <Supabase JWT>` | Org subscription & real PostgreSQL `COUNT(*)` quota usage |
| 11 | `/api/v1/jobs` | `POST` | `Bearer CRON_SECRET` | Serverless batch processor for `notification_outbox` + DLQ |

## 27 Resource Collections on `/api/v1/resource`
`organizations`, `memberships`, `properties`, `buildings`, `floors`, `rooms`, `beds`, `listings`, `tenants`, `contracts`, `master_leases`, `deposits`, `invoices`, `payments`, `utility_meters`, `meter_readings`, `maintenance_tickets`, `visitors`, `broker_leads`, `broker_commissions`, `owner_settlements`, `minimart_products`, `minimart_orders`, `notification_outbox`, `documents`, `ledger_entries`, `audit_logs`.
