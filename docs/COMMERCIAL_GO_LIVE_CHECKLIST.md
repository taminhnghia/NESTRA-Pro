# Commercial Go-Live Checklist (V2.3-RC1)

- [x] **Gate A:** Functional Demo (`240/240` Vitest, `33/33` Chromium E2E, `DIST_CLEAN_OK`, `DIST_SECRET_SCAN_CLEAN`)
- [x] **Gate B:** Real Backend Code Complete (Cloud Core V2, 11 Vercel functions, 27 CRUD resources, Tx V4, durable PayOS/Connect/Storage/Notifications/SaaS/BI)
- [x] **Gate C (Isolated PG):** Migrations `001`–`005`, `jose` JWT, cross-org 403, ACID tx, PayOS retry, Connect replay, DB rate limits verified on `@electric-sql/pglite`
- [ ] **Gate D:** Push to GitHub, green CI run, live Vercel smoke checks, Firefox & WebKit tests
- [ ] **Gate E:** Live Supabase DB/Auth/Storage, Email/SMTP, PayOS sandbox webhook, malware scan hook, WAF
- [ ] **Gate F:** Approve `monthly_price_vnd` pricing, publish PDPD/ToS/Privacy policies, TIM executive approval, enable `PAYOS_LIVE_ENABLED="true"`
