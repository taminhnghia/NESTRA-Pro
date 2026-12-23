# Known Limitations — MEGA RELEASE 08

1. **External GitHub Actions Run (`NOT_EXECUTED`):** This container has no `.git` repository or GitHub API token, so live Run #17 logs could not be fetched and a fresh GitHub Actions run could not be triggered.
2. **Live Vercel Target (`LIVE_VERIFICATION_PENDING`):** No Vercel CLI credentials exist in this environment to deploy or smoke-test `https://nestra-pro.vercel.app/` directly.
3. **Functional Demo Persistence Only (`PRODUCTION_PENDING`):** All operational/financial data persists client-side in IndexedDB (`DB_VERSION = 4`, schema `3.0.0`). There is no production SQL/backend database, real bank gateway, e-invoice authority link, real SMS/Zalo, or physical IoT/smart-lock connection.
4. **Browser Test Scope:** Chromium desktop (`1280x720` + `390x844`/`768x1024` viewport checks) was executed locally. The separate Playwright `mobile-chrome` (`Pixel 5`) project and cross-browser Firefox/WebKit suites were not run in this environment.
5. **Single-Pass Re-Run:** After fixing 4 E2E specs (`E08`, `E16`, `E20`, `E23`) following the initial `47/51` full run, only those 4 specs were re-executed (`4/4` PASS). Running the full 51-spec suite in CI on GitHub Actions will confirm clean end-to-end repeatability.
