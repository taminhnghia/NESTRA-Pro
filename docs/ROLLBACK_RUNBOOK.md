# Rollback Runbook (V2.3-RC1)

## 1. Application Rollback (Vercel)
1. Open Vercel Dashboard → **Deployments**.
2. Promote the previous verified deployment immediately (`Rollback` / `Promote to Production`).
3. Verify `GET /api/health` responds `200 JSON` and expected version/release.

## 2. Feature & Payment Kill-Switch
- Set `PAYOS_LIVE_ENABLED="false"` immediately to halt live payment initiation while keeping webhook inbox recording intact.
- Rotate compromised secrets (`SUPABASE_JWT_SECRET`, `PAYOS_CHECKSUM_KEY`, `NESTRA_CONNECT_WEBHOOK_SECRET`, `CRON_SECRET`) in Vercel immediately.

## 3. Database Safety Rules
- **Never** run destructive `DROP TABLE` rollback scripts against production financial tables (`ledger_entries`, `payments`, `invoices`, `audit_logs`, `webhook_inbox`).
- Use forward-fix migrations or restore from verified PITR snapshot into a fresh instance for SEV-1 corruption events.
- **Safety Policy:** Never lock smart doors or cut utilities during any rollback or billing incident.
