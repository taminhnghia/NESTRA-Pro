# Commercial Go-Live Checklist (V2.2-RC1)

## Code & Local Build (Gates A & B — DONE)
- [x] `npm run typecheck` (`0` errors)
- [x] `npm run test` (`232/232 PASS`)
- [x] `npm run build` (`2.23s`, `DIST_CLEAN_OK`, `DIST_SECRET_SCAN_CLEAN`)
- [x] Chromium E2E (`32/32 PASS` — `RT-01..08`, `BIZ-01..08`, `MAP-01..20`)
- [x] Shared Express & Vercel serverless handlers (`shared/cloudCore.ts`, `shared/cloudHandlers.ts`)
- [x] Ordered SQL migrations `001..004.sql` with membership-verified RLS

## Cloud & CI Verification (Gate C — PENDING)
- [ ] Push `V2.2-RC1` to GitHub and verify green GitHub Actions workflow
- [ ] Verify live Vercel deployment (`https://nestra-pro.vercel.app/api/health` returns `version: "2.2.0"`, `release: "V2.2-RC1"`)
- [ ] Execute Firefox & WebKit cross-browser smoke tests

## Database, Auth & Services (Gates D & E — CONFIGURATION_REQUIRED)
- [ ] Provision Supabase/PostgreSQL staging & prod, run migrations `001..004.sql`
- [ ] Replace client demo role switcher with server-side JWT Auth in `PRODUCTION` mode
- [ ] Run cross-tenant RLS isolation test (User A cannot read/write Org B)
- [ ] Configure live PayOS webhook + sandbox reconciliation test
- [ ] Configure Object Storage buckets + signed URLs + malware scanning hook
- [ ] Configure Email/SMS provider (SPF/DKIM verified)
- [ ] Configure distributed rate limiter / WAF (Vercel Firewall or Redis)
- [ ] Confirm commercial SLA for map tiles / geocoding / routing

## Business & Legal Approval (Gate F — PENDING_APPROVAL)
- [ ] Set final commercial `subscription_plans.monthly_price_vnd` in production DB
- [ ] Publish Terms of Service, Privacy Policy (PDPD / Decree 13 compliance), and SLA
- [ ] Obtain formal TIM executive Go-Live sign-off
