# SMP 12 — API Contract (Cloud Core V1.0)

All `/api/*` routes return JSON with `Content-Type: application/json; charset=utf-8`, `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `X-Request-Id`.

## Standard Envelope
```json
{
  "success": true,
  "requestId": "uuid",
  "timestamp": "ISO-8601",
  "version": "2.2.0",
  "release": "V2.2-RC1",
  "cloudCoreVersion": "1.0.0",
  "data": {},
  "error": null
}
```

## Endpoints
| Method & Path | Auth / Verification | Success | Fail-Closed / Errors |
| --- | --- | --- | --- |
| `GET /api/health` | Public (zero secrets) | `200` status, versions, service presence flags (`configured` / `mock_only` / `demo_fallback`) | — |
| `GET /api/v1/diagnostics` | `Authorization: Bearer <NESTRA_ADMIN_DIAGNOSTICS_TOKEN>` | `200` runtimeMode, nodeVersion, boolean env presence | `503` unconfigured, `401` invalid/missing token |
| `POST /api/v1/webhooks/payos` | Official sorted-key HMAC-SHA256 (`PAYOS_CHECKSUM_KEY`), `currency: "VND"` | `200` accepted (idempotent dedup flag) | `503` unconfigured, `400` bad payload/currency, `401` bad signature, `429` rate limit |
| `POST /api/v1/connect/events` | `X-Nestra-Signature` + `X-Nestra-Timestamp` (<=300s skew) using `NESTRA_CONNECT_WEBHOOK_SECRET`, Zod DTO (`schemaVersion: "3.0.0"`) | `202` accepted / `200` duplicate | `503` unconfigured, `401` expired/bad signature, `400` invalid DTO/JSON, `429` rate limit |
| `POST /api/v1/storage/validate-upload` | Zod schema + `validateUploadRequest` | `200` `bucketVisibility`, `sanitizedPath`, `signedUrlTtlSeconds`, `malwareScanRequired` | `400` disallowed MIME / oversized / path traversal |
| `ANY /api/*` (unknown) | Public | — | `404` JSON `NOT_FOUND` (never HTML SPA fallback) |
