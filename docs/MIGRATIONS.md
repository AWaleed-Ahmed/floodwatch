# Database schema and seed data (Supabase PostgreSQL)

FloodWatch stores all application data in 12 PostgreSQL tables in Supabase (`public` schema), accessed from the Java backend through PostgREST (`/rest/v1`).

## Schema and seed files
- [`supabase/schema.sql`](../supabase/schema.sql) — creates all 12 tables (`areas`, `shelters`, `alert_rules`, `alerts`, `subscriptions`, `baselines`, `incidents`, `supplies`, `allocations`, `teams`, `volunteers`, `users`), enables Row Level Security (blocking direct `anon`/`authenticated` PostgREST access), and grants privileges to `service_role`.
- [`supabase/seed.sql`](../supabase/seed.sql) — populates the initial reference and demo rows (`areas`, `shelters`, `alert_rules`, `baselines`, `supplies`, `teams`, `volunteers`, `users`).

## Initial setup
1. Run `supabase/schema.sql` once in the Supabase SQL Editor (or apply via Supabase migrations).
2. Run `supabase/seed.sql` once to load the initial areas, shelters, alert rules, baselines, relief stock, teams, volunteers, and demo user accounts.
3. Set `SUPABASE_URL` and `SUPABASE_SERVICE_KEY` in the root `.env` (kept server-side only; never commit `.env`).

## Updating schema or data
- Make schema or data changes with idempotent SQL (`CREATE TABLE IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`, `INSERT ... ON CONFLICT DO UPDATE/NOTHING`), applied via the Supabase SQL Editor or Supabase migrations.
- Keep `supabase/schema.sql` and `supabase/seed.sql` up to date alongside any Java model or repository change.
- Never wipe live tables such as `incidents`, `allocations`, `alerts`, or `subscriptions`.
- When `SUPABASE_URL` and `SUPABASE_SERVICE_KEY` are unset (for example in local tests via `TestStorageConfig`), the backend uses `InMemoryTableStorage` seeded from `api/src/test/resources/test-data/`.
