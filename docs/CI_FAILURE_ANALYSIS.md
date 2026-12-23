# CI Failure Analysis — MEGA RELEASE 08

## Root Causes Confirmed Locally

1. **Missing `package-lock.json` (P0 Blocker)**
   - `.github/workflows/ci.yml` uses `cache: npm` and `npm ci`, which strictly require a committed `package-lock.json`.
   - Prior baseline repository had no `package-lock.json`.
2. **Peer Dependency `ERESOLVE` Conflict**
   - Running official `npm install --package-lock-only` failed with `ERESOLVE`: `vite@8.4.4` requires `peerOptional esbuild@"^0.27.0 || ^0.28.0"`, while `package.json` pinned `esbuild@"^0.25.0"`.
3. **E2E Role Guard & Route Path Drift**
   - Five route-coverage specs (`E04`–`E39`) navigated directly to `/host/*` or `/tenant` without switching demo role via `switchDemoAccount`, hitting the onboarding security guard.
   - Three spec paths did not match `HostPortal.tsx`:
     - `/host/transfers` → `/host/room-transfer`
     - `/host/financial-engine` → `/host/accounts-payable`
     - `/host/meters` → `/host/utilities/quick-entry`
   - `E23` failed `not.toContainText("NaN")` because the page subtitle literally reads `"không phát sinh NaN / Infinity"`.

## Fixes Applied

- Updated `/package.json`: `"esbuild": "^0.28.0"` and `"engines": { "node": ">=22.0.0" }`.
- Generated `/package-lock.json` with official `npm install --package-lock-only --no-audit --no-fund` (no `--force`, no `--legacy-peer-deps`).
- Verified clean `npm ci --no-audit --no-fund` (`added 430 packages`).
- Updated `/.github/workflows/ci.yml`: artifact upload changed to `if: always()` so Playwright HTML reports upload on both success and failure.
- Fixed role switching, route paths, and assertions in `tests/e2e/*.spec.ts`.

## External Verification Status

- Live GitHub Actions Run #17 logs: `NOT_EXECUTED` (no `.git` directory or GitHub credentials in container).
- Next CI run after pushing `package-lock.json`, `package.json`, `ci.yml`, and updated E2E specs: `LIVE_VERIFICATION_PENDING`.
