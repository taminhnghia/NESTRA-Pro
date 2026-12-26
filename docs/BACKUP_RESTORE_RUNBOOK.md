# Backup & Restore Runbook (V2.3-RC1)

## Demo Mode (IndexedDB)
- Export JSON backup via `/admin/system-health` → validate schema/record counts → test restore in clean browser profile.

## Production PostgreSQL / Supabase
- Enable automated daily backups + Point-In-Time Recovery (PITR).
- Logical dump: `pg_dump "$DATABASE_URL" --format=custom --no-owner --file="nestra_v23_$(date +%F).dump"`
- Staging restore verification:
  1. Restore into isolated staging database (`pg_restore --clean --if-exists --dbname="$STAGING_DB_URL" nestra_v23_*.dump`).
  2. Verify `schema_migrations` contains `001`–`005`.
  3. Reconcile `payments`, `invoices`, `ledger_entries`, `webhook_inbox`, `deposits`, and `owner_settlements`.
  4. Verify RLS enabled across all tenant-scoped tables and run a two-org read/write denial check.
