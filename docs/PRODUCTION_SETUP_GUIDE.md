# Production Setup Guide (NESTRA Pro V2.3-RC1)

1. **Supabase / PostgreSQL & Auth**
   - Create staging and production projects.
   - Run `database/migrations/001..005.sql` strictly in order (`psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f ...`).
   - Seed SaaS plan definitions (`seedSubscriptionPlansIdempotent`, leaving `monthly_price_vnd = NULL` until TIM approves pricing).
   - Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `SUPABASE_JWT_SECRET` (or `SUPABASE_JWKS_URL`), `SUPABASE_JWT_ISSUER`, `SUPABASE_JWT_AUDIENCE`.
2. **Object Storage**
   - Provision private bucket for contracts/IDs/receipts and public CDN bucket for listing photos.
   - Set `OBJECT_STORAGE_ENDPOINT`, `OBJECT_STORAGE_BUCKET`, `OBJECT_STORAGE_ACCESS_KEY`, `OBJECT_STORAGE_SECRET_KEY`, and optional `STORAGE_MALWARE_SCAN_WEBHOOK_URL`.
3. **PayOS**
   - Point webhook to `https://<domain>/api/v1/webhooks/payos`.
   - Set `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, `PAYOS_RETURN_URL`, `PAYOS_CANCEL_URL`. Keep `PAYOS_LIVE_ENABLED="false"` until sandbox reconciliation passes.
4. **Email / SMS & CRON Processor**
   - Set `EMAIL_PROVIDER_API_KEY`, `EMAIL_FROM_ADDRESS` (SPF/DKIM verified), and `CRON_SECRET` (>=16 random bytes).
   - Schedule Vercel Cron calling `POST /api/v1/jobs` with `Authorization: Bearer $CRON_SECRET`.
5. **Diagnostics & Environment Isolation**
   - Set `NESTRA_ADMIN_DIAGNOSTICS_TOKEN` (>=16 random bytes).
   - Set `APP_RUNTIME_MODE=STAGING` → test → `PRODUCTION` with `NESTRA_ALLOW_DEMO_FALLBACK=false` and `VITE_ENABLE_DEMO_MODE=false`.
