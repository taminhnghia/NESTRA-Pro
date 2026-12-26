# SaaS Subscription & Entitlement Model (V2.2-RC1)

Implemented in `src/services/SaaSSubscriptionService.ts` and persisted in PostgreSQL (`subscription_plans`, `org_subscriptions` in `database/migrations/003_operations_iot_minimart_connect.sql`).

> **Commercial Pricing Notice:** `monthlyPriceVnd` is intentionally `null` in source code. Commercial pricing must be configured in the production database after TIM executive approval — never hardcoded in frontend source.

| Plan Code | Trial Days | Max Buildings | Max Rooms | Max Staff | Storage (MB) | Key Entitlements |
| --- | --- | --- | --- | --- | --- | --- |
| `starter` | 14 | 2 | 30 | 3 | 1,024 | Smart Map, Financial OS, NESTRA Connect |
| `professional` | 14 | 10 | 200 | 15 | 10,240 | + Broker Network, Executive BI, Smart Building IoT |
| `business` | 30 | 50 | 1,500 | 100 | 102,400 | + NEXO ERP, Custom Domain |
| `enterprise` | 30 | Unlimited | Unlimited | Unlimited | Unlimited | + Priority SLA |

## Enforcement Helpers
- `checkOrgQuota(planCode, metric, currentCount)` — Returns `{ allowed, limit, current, reason? }`.
- `hasPlanEntitlement(planCode, feature)` — Deterministic feature gate backed by plan template.
- **Demo Mode Guarantee:** Zero real charges occur in `DEMO` mode.
