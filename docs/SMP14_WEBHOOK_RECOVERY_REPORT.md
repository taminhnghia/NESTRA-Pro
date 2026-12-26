# SMP 14 Webhook Crash-Recovery Report

## State Machine (`webhook_inbox` — Migration `006`)
- Allowed statuses: `RECEIVED | PROCESSING | PROCESSED | RETRY_PENDING | FAILED | DEAD_LETTER | DLQ | DUPLICATE`.
- Lease columns: `worker_id`, `locked_at`, `lease_expires_at`, `next_retry_at`, `max_attempts` (default `5`).

## Verified Recovery Rules (`smp14Certification.test.ts` on PGlite)
1. **Only `PROCESSED` / `DUPLICATE`** (with matching canonical `payload_hash`) returns `200 { duplicate: true }` with zero double-posting.
2. **Payload Tamper:** Same `reference` with modified `payload_hash` returns `409 PAYLOAD_CONFLICT` and logs a `HIGH` security event.
3. **Crash / Failure Reclaim:** `RECEIVED`, `FAILED`, `RETRY_PENDING`, or expired `PROCESSING` (`lease_expires_at < NOW()`) are atomically reclaimed with a new lease and incremented `attempts`.
4. **Concurrent Worker Protection:** Active non-expired `PROCESSING` lease returns `409 CONCURRENT_PROCESSING`.
5. **Dead-Letter Guard:** Exceeding `max_attempts` transitions to `DEAD_LETTER` and returns `422 WEBHOOK_DEAD_LETTER`.
6. **Commit Ordering:** Transitions to `PROCESSED` **only after** ACID `postPaymentAtomic`, `payment_intents` update, and `notification_outbox` insert complete.
