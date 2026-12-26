# Production Environment Variable Matrix (V2.3-RC1)

> Never prefix secrets, JWT keys, service-role keys, or webhook keys with `VITE_`.

| Variable | Scope | Required | Service |
| --- | --- | --- | --- |
| `APP_RUNTIME_MODE` | Server | Yes | `DEMO` / `STAGING` / `PRODUCTION` |
| `NESTRA_ALLOW_DEMO_FALLBACK` | Server | Prod Yes | Keep `"false"` |
| `DATABASE_URL` | Server | Prod Yes | PostgreSQL connection pool |
| `SUPABASE_URL` | Hybrid | Prod Yes | Supabase project URL |
| `SUPABASE_ANON_KEY` | Hybrid | Prod Yes | Public anon key (RLS enforced) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server | Prod Yes | Server-only storage/admin |
| `SUPABASE_JWT_SECRET` / `SUPABASE_JWKS_URL` | Server | Prod Yes | `jose` cryptographic verification |
| `SUPABASE_JWT_ISSUER` / `SUPABASE_JWT_AUDIENCE` | Server | Prod Yes | Claim enforcement (`authenticated`) |
| `OBJECT_STORAGE_ENDPOINT` / `BUCKET` / `ACCESS_KEY` / `SECRET_KEY` | Server | Prod Yes | Signed-URL storage |
| `STORAGE_MALWARE_SCAN_WEBHOOK_URL` | Server | Optional | Malware scan hook |
| `PAYOS_CLIENT_ID` / `API_KEY` / `CHECKSUM_KEY` / `RETURN_URL` / `CANCEL_URL` | Server | Prod Yes | Official PayOS integration |
| `PAYOS_LIVE_ENABLED` | Server | Safety | Keep `"false"` until approved |
| `EMAIL_PROVIDER_API_KEY` / `EMAIL_FROM_ADDRESS` | Server | Prod Yes | Transactional email |
| `SMTP_HOST` / `PORT` / `USER` / `PASS` | Server | Optional | Alternative SMTP adapter |
| `SMS_PROVIDER_API_KEY` | Server | Optional | OTP / urgent alerts |
| `MAP_TILE_URL` / `MAP_GEOCODING_URL` / `MAP_ROUTING_URL` / `MAP_PROVIDER_API_KEY` | Hybrid/Server | Optional | Commercial Maps SLA |
| `GEMINI_API_KEY` | Server | Optional | Server-side `/api/ai/*` |
| `NESTRA_CONNECT_BASE_URL` / `API_KEY` / `WEBHOOK_SECRET` | Server | Optional | Connect V3 signed sync |
| `N8N_WEBHOOK_URL` / `WEBHOOK_SECRET` | Server | Optional | Automation |
| `NEXO_ERP_BASE_URL` / `WEBHOOK_SECRET` | Server | Optional | ERP sync |
| `SMART_BUILDING_GATEWAY_URL` | Server | Optional | IoT gateway |
| `NESTRA_ADMIN_DIAGNOSTICS_TOKEN` | Server | Prod Yes | Diagnostics auth (>=16 chars) |
| `CRON_SECRET` | Server | Prod Yes | `/api/v1/jobs` auth (>=16 chars) |
