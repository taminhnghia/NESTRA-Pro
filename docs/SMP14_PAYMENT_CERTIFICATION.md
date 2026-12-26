# SMP 14 Payment Certification (PayOS v2 + Durable Engine)

- **Provider Client (`shared/services/PayOSPaymentEngine.ts`):**
  - `POST https://api-merchant.payos.vn/v2/payment-requests`
  - `GET https://api-merchant.payos.vn/v2/payment-requests/{orderCode}`
  - `POST https://api-merchant.payos.vn/v2/payment-requests/{orderCode}/cancel`
  - Official headers: `x-client-id`, `x-api-key`, sorted-key HMAC-SHA256 `signature`, SSRF host allowlist (`api-merchant.payos.vn`).
- **No Fake URLs:** When `PAYOS_LIVE_ENABLED !== "true"` or keys are missing, returns `providerStatus: "LIVE_DISABLED"` and `checkoutUrl: null`, `qrCode: null`.
- **Sequence Allocation:** `nextval('payos_order_code_seq')` (migration `006`).
- **Org-Scoped Idempotency:** Scoped by `(organization_id, idempotency_key)` with canonical SHA-256 `request_hash`; mismatched reuse returns HTTP `409 IDEMPOTENCY_KEY_CONFLICT`.
- **Verification Status:** Mocked provider contract & real PGlite ACID reconciliation **PASSED** (`smp14Certification.test.ts`). Live PayOS sandbox/production handshake: **LIVE_VERIFICATION_PENDING**.
