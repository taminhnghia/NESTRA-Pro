# NESTRA Connect V2 — Event API Contract

- **Status:** Ingestion route & signature verification `IMPLEMENTED_AND_TESTED`; live marketplace sync `MOCK_ONLY` / `CONFIGURATION_REQUIRED`.
- **Endpoint:** `POST /api/v1/connect/events`
- **Required Headers:**
  - `Content-Type: application/json`
  - `X-Nestra-Timestamp`: Unix epoch seconds (accepted skew `<= 300s` to prevent replay attacks)
  - `X-Nestra-Signature`: Lowercase hex `HMAC-SHA256(NESTRA_CONNECT_WEBHOOK_SECRET, "${timestamp}.${rawBody}")`

## Event Envelope (`schemaVersion: "3.0.0"`)
```json
{
  "schemaVersion": "3.0.0",
  "eventId": "evt_20261226_001",
  "idempotencyKey": "org-1:ROOM_AVAILABILITY_UPDATED:room-101:rev5",
  "eventType": "ROOM_AVAILABILITY_UPDATED",
  "organizationId": "org-1",
  "entityId": "room-101",
  "occurredAt": "2026-12-26T10:00:00.000Z",
  "payload": { "status": "AVAILABLE", "rentVnd": 4500000 }
}
```

## Supported Event Types
- `PROPERTY_UPSERTED`
- `ROOM_AVAILABILITY_UPDATED`
- `RENT_PRICE_UPDATED`
- `LISTING_PUBLISHED`
- `LISTING_WITHDRAWN`
- `LEAD_CREATED`
- `VIEWING_BOOKED`
- `RESERVATION_REQUESTED`
- `BROKER_REFERRAL_CREATED`
- `CONTRACT_STATUS_UPDATED`

## Responses
- `202 Accepted` — Signature valid, DTO valid, queued (`duplicate: false`)
- `200 OK` — Duplicate `eventId` safely acknowledged (`duplicate: true`)
- `400 Bad Request` — `INVALID_JSON` or `INVALID_EVENT_DTO`
- `401 Unauthorized` — `MISSING_CREDENTIALS`, `TIMESTAMP_EXPIRED`, or `INVALID_SIGNATURE`
- `429 Too Many Requests` — Rate limit exceeded
- `503 Service Unavailable` — `CONNECT_NOT_CONFIGURED` (fail closed)
