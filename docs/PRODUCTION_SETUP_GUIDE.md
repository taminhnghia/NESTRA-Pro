# One-Time Production Setup Guide (NESTRA Pro V2.2-RC1)

Follow the TIM Standard: **CODE FIRST → SERVICES LAST → ONE-TIME SETUP → GO LIVE**.

1. **Supabase / PostgreSQL & Auth (Required)**
   - Create production and staging projects at `https://supabase.com/dashboard`.
   - Apply migrations strictly in order: `database/migrations/001..004.sql`.
   - Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `DATABASE_URL` in Vercel (server-only for service role & DB URL).
2. **Object Storage (Required)**
   - Create public CDN bucket (listing photos) and private signed-URL bucket (contracts, IDs, receipts, maintenance photos).
   - Set `OBJECT_STORAGE_ENDPOINT`, `OBJECT_STORAGE_BUCKET`, `OBJECT_STORAGE_ACCESS_KEY`, `OBJECT_STORAGE_SECRET_KEY`.
   - Route uploads through `/api/v1/storage/validate-upload` rules and attach real malware scanning before production.
3. **PayOS Payments (Required)**
   - Register webhook HTTPS endpoint: `https://<domain>/api/v1/webhooks/payos`.
   - Set `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, `PAYOS_RETURN_URL`, `PAYOS_CANCEL_URL` (never `VITE_*`).
4. **Email / SMS Messaging (Email Required, SMS Optional)**
   - Configure SPF/DKIM domain and set `EMAIL_PROVIDER_API_KEY`, `EMAIL_FROM_ADDRESS` (and optional `SMS_PROVIDER_API_KEY`).
5. **Diagnostics & Runtime Mode**
   - Generate a 32+ byte random `NESTRA_ADMIN_DIAGNOSTICS_TOKEN`.
   - Keep `APP_RUNTIME_MODE=DEMO` until staging verification passes, then move to `STAGING` → `PRODUCTION`.
6. **Optional Ecosystem Integrations**
   - Map SLA provider (`MAP_TILE_URL`, `MAP_GEOCODING_URL`, `MAP_ROUTING_URL`, `MAP_PROVIDER_API_KEY`).
   - Gemini server-side AI (`GEMINI_API_KEY`).
   - NESTRA Connect V2 (`NESTRA_CONNECT_BASE_URL`, `NESTRA_CONNECT_API_KEY`, `NESTRA_CONNECT_WEBHOOK_SECRET`).
   - n8n (`N8N_WEBHOOK_URL`, `N8N_WEBHOOK_SECRET`), NEXO ERP (`NEXO_ERP_BASE_URL`, `NEXO_ERP_WEBHOOK_SECRET`), Smart Building (`SMART_BUILDING_GATEWAY_URL`).
7. **Post-Setup Verification**
   - Check `/api/health` and authenticated `/api/v1/diagnostics`.
   - Remember: env presence sets status to `CONFIGURED` only — perform live handshake tests before marking `CONNECTED` or `VERIFIED`.
