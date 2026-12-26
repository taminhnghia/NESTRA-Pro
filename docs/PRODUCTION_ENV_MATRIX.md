# Production Environment Variable Matrix (V2.2-RC1)

> Never prefix secret, service-role, checksum, or webhook signing keys with `VITE_`. Never store secret values in repo files or browser storage.

| Variable | Scope | Required? | Service | Notes |
| --- | --- | --- | --- | --- |
| `APP_RUNTIME_MODE` | Server | Yes | Cloud Core | `DEMO` / `STAGING` / `PRODUCTION` |
| `NESTRA_ADMIN_DIAGNOSTICS_TOKEN` | Server | Prod Yes | Diagnostics | >=16 chars; endpoint returns `503` if unset |
| `SUPABASE_URL` | Hybrid | Prod Yes | Supabase | Project URL |
| `SUPABASE_ANON_KEY` | Hybrid | Prod Yes | Supabase | Public anon key only (protected by RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server | Prod Yes | Supabase | **Server-only**, bypasses RLS |
| `DATABASE_URL` | Server | Prod Yes | PostgreSQL | Migrations & server queries |
| `PAYOS_CLIENT_ID` | Server | Prod Yes | PayOS | Payment gateway client ID |
| `PAYOS_API_KEY` | Server | Prod Yes | PayOS | Payment gateway API key |
| `PAYOS_CHECKSUM_KEY` | Server | Prod Yes | PayOS | Official HMAC-SHA256 webhook verification |
| `PAYOS_RETURN_URL` | Server | Prod Yes | PayOS | HTTPS return URL |
| `PAYOS_CANCEL_URL` | Server | Prod Yes | PayOS | HTTPS cancel URL |
| `OBJECT_STORAGE_ENDPOINT` | Server | Prod Yes | Storage | S3/Supabase storage endpoint |
| `OBJECT_STORAGE_BUCKET` | Server | Prod Yes | Storage | Target bucket |
| `OBJECT_STORAGE_ACCESS_KEY` | Server | Prod Yes | Storage | Server-only |
| `OBJECT_STORAGE_SECRET_KEY` | Server | Prod Yes | Storage | Server-only |
| `EMAIL_PROVIDER_API_KEY` | Server | Prod Yes | Email | Transactional email API |
| `EMAIL_FROM_ADDRESS` | Server | Prod Yes | Email | Verified SPF/DKIM sender |
| `SMS_PROVIDER_API_KEY` | Server | Optional | SMS | OTP & urgent alerts |
| `MAP_TILE_URL` | Client | Optional | Maps | Commercial SLA tile template |
| `MAP_GEOCODING_URL` | Server | Optional | Maps | Server-side geocoding |
| `MAP_ROUTING_URL` | Server | Optional | Maps | Server-side routing |
| `MAP_PROVIDER_API_KEY` | Server | Optional | Maps | Keep geocoding/routing key server-side |
| `GEMINI_API_KEY` | Server | Optional | AI | Server-side `/api/ai/*` only |
| `NESTRA_CONNECT_BASE_URL` | Server | Optional | Connect V2 | Marketplace API endpoint |
| `NESTRA_CONNECT_API_KEY` | Server | Optional | Connect V2 | Server-only bearer/API key |
| `NESTRA_CONNECT_WEBHOOK_SECRET` | Server | Optional | Connect V2 | HMAC-SHA256 signing secret |
| `N8N_WEBHOOK_URL` | Server | Optional | n8n | Signed HTTPS automation webhook |
| `N8N_WEBHOOK_SECRET` | Server | Optional | n8n | HMAC signing secret |
| `NEXO_ERP_BASE_URL` | Server | Optional | NEXO ERP | ERP/accounting base URL |
| `NEXO_ERP_WEBHOOK_SECRET` | Server | Optional | NEXO ERP | HMAC signing secret |
| `SMART_BUILDING_GATEWAY_URL` | Server | Optional | IoT | Gateway URL (zero raw biometrics) |
