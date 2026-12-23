# Known Limitations — MEGA RELEASE 09

1. **External GitHub Actions (`EXTERNAL_CI_PENDING`):** Container has no `.git` repository or GitHub token to push commits or trigger a live workflow run after `51297701784`.
2. **Live Vercel Verification (`LIVE_VERIFICATION_PENDING`):** No Vercel CLI credentials are available in this environment to verify `https://nestra-pro.vercel.app/` directly.
3. **Git-Tracked Artifacts Cleanup:** `.gitignore` now excludes `test-results/`, `playwright-report/`, `playwright/.cache/`, and `blob-report/`, and local artifact directories were removed. Run `git rm -r --cached test-results playwright-report` locally if previously committed on GitHub.
4. **Client-Side Demo Authorization (`PRODUCTION_PENDING`):** Transaction Engine V3.4 enforces strict rules over IndexedDB (`DB_VERSION = 4`) for demo integrity, not commercial server-side authentication/security.
5. **Business Acceptance UI Depth:** Financial/lifecycle scenarios A–G are verified in Vitest integration suites plus real UI mutation `BIZ-04` (cashbook voucher + F5 reload). Full multi-step Chromium UI scripts for every sub-step of Scenarios A–G remain incremental.
6. **External Map Tiles:** OpenStreetMap free tiles require internet access; if offline or blocked, coordinates and markers remain interactive with an inline warning banner.
