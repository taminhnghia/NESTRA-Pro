# SMP 14 Vercel Verification

- **Serverless Function Count:** **12 / 12** (exact fit for Vercel Hobby limit):
  1. `api/health.ts`
  2. `api/v1/auth.ts`
  3. `api/v1/bi.ts`
  4. `api/v1/commands.ts` *(new in V2.4-RC1)*
  5. `api/v1/diagnostics.ts`
  6. `api/v1/jobs.ts`
  7. `api/v1/resource.ts`
  8. `api/v1/saas.ts`
  9. `api/v1/connect/events.ts`
  10. `api/v1/payments/intents.ts`
  11. `api/v1/storage/validate-upload.ts`
  12. `api/v1/webhooks/payos.ts`
- **Local Production Build Check:** `npm run build` succeeded, `dist/assets/aistudio` absent, zero secret values in `dist/`.
- **Live Vercel Deployment:** **LIVE_VERIFICATION_PENDING** (no Vercel CLI token in this container).
