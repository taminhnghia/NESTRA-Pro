# SMP 12 — Architecture Overview (V2.2-RC1)

```text
[ Browser SPA (React 19 + Vite + Leaflet Smart Map V3.1 + IndexedDB v4 DEMO) ]
        │
        ├── /api/health                 (Shared Health Contract — zero secrets)
        ├── /api/v1/diagnostics         (Bearer NESTRA_ADMIN_DIAGNOSTICS_TOKEN, fail-closed)
        ├── /api/v1/webhooks/payos      (Official sorted-key HMAC-SHA256 + VND + dedup)
        ├── /api/v1/connect/events      (Timestamped HMAC-SHA256 + Zod DTO + replay guard)
        └── /api/v1/storage/validate-upload (MIME/size/path-traversal + PUBLIC_CDN/PRIVATE_SIGNED)
                        │
        ┌───────────────┴───────────────┐
        ▼                               ▼
  Express (`server.ts`)     Vercel Serverless (`api/**/*.ts`)
        └───────────────┬───────────────┘
                        ▼
        Shared Cloud Core V1.0 (`/shared/cloudCore.ts`,
        `/shared/cloudHandlers.ts`, `/shared/storagePolicy.ts`)
                        │ (Future One-Time Setup)
                        ▼
  Supabase / PostgreSQL (`database/migrations/001..004.sql` + RLS)
  Object Storage · PayOS · Email/SMS · NESTRA Connect V2 · n8n · NEXO ERP
```

## Key Design Decisions
- **Single Source of Truth:** Both Express (`server.ts`) and Vercel Serverless functions execute the exact same pure handlers in `/shared/cloudHandlers.ts`.
- **Fail-Closed by Default:** Missing secrets (`NESTRA_ADMIN_DIAGNOSTICS_TOKEN`, `PAYOS_CHECKSUM_KEY`, `NESTRA_CONNECT_WEBHOOK_SECRET`) return HTTP `503` (never silently allow traffic).
- **Honest Readiness Semantics:** Env presence produces `CONFIGURED` only — `CONNECTED` and `VERIFIED` require a live handshake check.
- **Safety Guarantees:** Raw biometric templates are prohibited; `CAMERA_META` is blocked inside `ROOM`; smart doors and utilities can never auto-lock or disconnect for overdue rent.
