# SMP 13 — Auth & Security Report

## Cryptographic Auth (`shared/auth/jwtAuth.ts`)
- Verifies real **HS256** (`SUPABASE_JWT_SECRET`) or **RS256/ES256 JWKS** (`SUPABASE_JWKS_URL`) via `jose`.
- Enforces `iss`, `aud`, `exp`, and UUID `sub` claim.
- Rejects expired, wrong-audience, wrong-issuer, malformed, and tampered tokens (verified in `SMP13-03`).
- Queries authoritative `organization_memberships` (`status = 'ACTIVE'`) in PostgreSQL — **never trusts browser-supplied `organization_id` or `role`**.
- Logs denied cross-org access (`403 CROSS_ORG_ACCESS_DENIED`), invalid webhook signatures, amount mismatches, and replay detections into `security_events`.

## Distributed & Data Security
- **Durable Rate Limiting:** `rate_limit_buckets` PostgreSQL table replaces memory-only maps.
- **Durable Replay Protection:** `replay_nonces` PostgreSQL table blocks duplicate signed webhooks across restarts.
- **Storage Safety:** `ObjectStorageEngine` checks file magic bytes (`JPEG`, `PNG`, `WEBP`, `PDF`), generates server-side org-scoped paths, keeps identity/contract docs `PRIVATE_SIGNED`, and writes `storage_access_logs`.
- **Secret Hygiene:** `DIST_SECRET_SCAN_CLEAN` across production bundle; `dist/assets/aistudio` stripped (`DIST_CLEAN_OK`).
- **Safety Policy:** Zero raw biometric templates stored; `CAMERA_META` banned in `ROOM`; smart doors/utilities never auto-lock or shut off for overdue rent.

## Remaining Live Security Verification
- Run live Supabase Auth email/password/MFA/recovery + two-user RLS penetration test once staging Supabase project is provisioned.
- Attach external malware scanner webhook & Vercel Firewall WAF rules.
