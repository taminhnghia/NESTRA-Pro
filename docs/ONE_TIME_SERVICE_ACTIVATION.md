# One-Time Service Activation Checklist (TIM Session)

Complete these in priority order **once** to unlock Gates D & E:

1. **Supabase Database (`REQUIRED`)** — `https://supabase.com/dashboard`
   - Run `001`–`005` migrations, supply `DATABASE_URL` + `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`.
2. **Supabase Auth (`REQUIRED`)** — Same project
   - Supply `SUPABASE_ANON_KEY`, `SUPABASE_JWT_SECRET` (or `SUPABASE_JWKS_URL`), `SUPABASE_JWT_ISSUER`, enable MFA.
3. **Supabase / Object Storage (`REQUIRED`)** — Same project or S3
   - Create `public-listings` and `private-documents` buckets; attach malware scan hook.
4. **Transactional Email (`REQUIRED`)** — `https://resend.com/`
   - Verify SPF/DKIM domain, supply `EMAIL_PROVIDER_API_KEY`, `EMAIL_FROM_ADDRESS`.
5. **PayOS (`REQUIRED` for payments)** — `https://my.payos.vn/`
   - Register webhook `https://nestra-pro.vercel.app/api/v1/webhooks/payos`; keep `PAYOS_LIVE_ENABLED="false"` until sandbox test passes.
6. **Vercel & Custom Domain (`REQUIRED`)** — `https://vercel.com/`
   - Add env vars, deploy, set `CRON_SECRET` + `NESTRA_ADMIN_DIAGNOSTICS_TOKEN`, verify `/api/health` and `/api/v1/diagnostics`.
7. **Optional Add-ons:** SMS OTP, Gemini AI, Commercial Map SLA, Geocoding/Routing, n8n, NEXO ERP, Smart Building Gateway, NESTRA Connect V3.

> Never store secret values in browser storage or git. Env presence only promotes status to `CONFIGURED` — run live handshake tests before marking `VERIFIED`.
