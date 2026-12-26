# SMP 14 Frontend–Backend Matrix

| Frontend Module | Endpoint / Adapter | Auth | Org Isolation | Demo Fallback |
|---|---|---|---|---|
| `/auth` (`AuthPage.tsx`) | Supabase Auth REST + `GET /api/v1/auth` + `GET /api/health` | Bearer JWT (in-memory) | Org selector from server memberships | Strictly isolated from Demo mode |
| `ProductionApiClient` CRUD | `GET/POST/PATCH/DELETE /api/v1/resource` (27 resources) | Bearer JWT | `X-Organization-Id` + server auth check | None (fails closed) |
| `ProductionApiClient.executeCommand` | `POST /api/v1/commands` (12th Vercel function) | Bearer JWT + RBAC | Server-enforced `auth.organizationId` | None (fails closed) |
| `ProductionApiClient.createPaymentIntent` | `POST /api/v1/payments/intents` | Bearer JWT + FIN role | Server-enforced | None (no fake URLs) |
| `ProductionApiClient.fetchBIReport` | `GET /api/v1/bi` | Bearer JWT | Server-enforced | None |
| `ProductionApiClient.fetchSaaSStatus` | `GET /api/v1/saas` | Bearer JWT | Server-enforced | None |
| `AdminPortal` Service Setup Center V4 | `GET /api/health` (+ admin diagnostics token) | Public minimal / Admin Bearer | N/A | Shows env names only, zero secrets |
| Public Demo / Portals | `IndexedDBRepository` v4 | Demo switcher | Client org filter | `DEMO` mode only |
