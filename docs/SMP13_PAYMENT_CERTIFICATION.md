# SMP 13 — PayOS Payment Certification

- **Implementation:** `shared/services/PayOSPaymentEngine.ts`, `api/v1/payments/intents.ts`, `api/v1/webhooks/payos.ts`
- **Live Activation Flag:** `PAYOS_LIVE_ENABLED="false"` (stays disabled until TIM approves commercial cutover)

## Verified End-to-End Flow (Real PostgreSQL WASM `PGlite`)
1. `createPayOSPaymentIntent` creates `payment_intents` row mapping exact remaining invoice balance (`BIGINT` VND) to unique numeric `order_code`.
2. Invalid HMAC-SHA256 signature returns `401 INVALID_SIGNATURE` and logs `PAYOS_INVALID_SIGNATURE` in `security_events`.
3. Amount mismatch returns `409 AMOUNT_MISMATCH`, marks `webhook_inbox.status = 'FAILED'`, and logs `PAYOS_AMOUNT_MISMATCH`.
4. Valid signed webhook (`code = "00"`, `currency = "VND"`, exact amount):
   - Inserts `webhook_inbox` with `UNIQUE (provider, external_event_id)` **before** acknowledging.
   - Posts `payments` row, updates `invoices` → `PAID`, posts `RENT_REVENUE` ledger entry, writes `audit_logs`, `outbox_events`, and `notification_outbox` inside ACID transaction.
5. **Cross-restart duplicate retry:** Returns `200 { duplicate: true }` with `payments` row count remaining strictly `1` (zero in-memory `Set` used).
6. **Reversal:** `reversePaymentAtomic` reverses invoice balance and inserts immutable `REVERSAL` ledger entry.
7. Browser redirects are **never** accepted as proof of payment.

## Pending Live Verification
- Configure `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` and execute one sandbox webhook round-trip against staging PayOS account.
