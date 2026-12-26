# Backup & Restore Runbook (V2.2-RC1)

## 1. Functional Demo (IndexedDB Local Storage)
- **Backup:** Navigate to `/admin/system-health` → click **Export Backup (JSON)** (validates schema & version metadata).
- **Restore:** Import the exported JSON via the restore control; validate record counts and run `/host/data-integrity` checks afterward.

## 2. Production PostgreSQL / Supabase (Post-Cutover)
- **Scheduled Backups:** Enable daily automated snapshots + Point-In-Time Recovery (PITR) in Supabase/PostgreSQL.
- **Logical Dump Command (Operator Only):**
  ```bash
  pg_dump "$DATABASE_URL" --format=custom --no-owner --file="nestra_prod_$(date +%F).dump"
  ```
- **Restore Drill (Staging First — Never Directly Over Prod):**
  1. Restore dump into isolated staging database (`pg_restore --clean --if-exists --dbname="$STAGING_DB_URL" nestra_prod_*.dump`).
  2. Verify `schema_migrations`, row counts across `organizations`, `contracts`, `invoices`, `payments`, `ledger_entries`.
  3. Confirm ledger balance (`SUM(debits) = SUM(credits)`) and RLS policies enabled on all 29 tenant tables.
  4. Document actual Recovery Time Objective (RTO) and Recovery Point Objective (RPO) during quarterly drill.
- **Retention & Security:** Encrypt backup artifacts at rest, restrict access to database admins, and never commit dumps to git.
