# Incident Response Runbook (V2.2-RC1)

## Severity Levels
- **SEV-1 (Critical):** Auth bypass, cross-tenant data leak, payment reconciliation corruption, full outage.
- **SEV-2 (High):** PayOS webhook failures, map outage across all 3 providers, elevated `5xx` error rate.
- **SEV-3 (Medium):** Single integration degraded (Email/SMS/Connect V2), non-blocking UI regression.

## Immediate Triage Steps
1. **Check Health & Diagnostics:**
   - Public: `GET /api/health` (verify `version`, `runtimeMode`, `cloudCoreVersion`).
   - Admin: `GET /api/v1/diagnostics` with `Authorization: Bearer $NESTRA_ADMIN_DIAGNOSTICS_TOKEN`.
2. **Trace Request IDs:** Collect `X-Request-Id` from affected API responses to correlate Vercel/server logs (logs redact secrets & PII automatically).
3. **Containment:**
   - Credential compromise → immediately rotate key in Vercel/Supabase and confirm old webhook signature fails (`401`).
   - Webhook flood or malformed traffic → keep route fail-closed or tighten WAF rate limits.
   - Bad deployment → roll back immediately via Vercel Deployments dashboard.
4. **Safety Policy (Non-Negotiable):** Never trigger automated smart-door lockouts or utility shutoffs during billing/system incidents.
5. **Post-Incident Review:** Record root cause, affected orgs, timeline, containment time, and permanent test added before closing ticket.
