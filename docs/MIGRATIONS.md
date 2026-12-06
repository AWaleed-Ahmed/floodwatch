# Data migrations (Supabase Storage)

FloodWatch stores its data as JSON files in the private Supabase Storage bucket `floodwatch-data`. There are no Postgres tables, so `supabase db push` and `supabase migration` don't apply. Data changes go through `scripts/migrate.py`, which plays the same role for the bucket.

## How it works
- Each migration is a file in `migrations/` named `NNNN_short_name.py`, for example `0004_add_new_sector.py`. Each file defines `up(store)`.
- Migrations run in number order. Each one runs **once**: the bucket's `_migrations.json` records which have been applied and when.
- Before a migration replaces a file, the old version is copied to `backups/<UTC timestamp>/<file>` in the bucket.
- Settings come from the shared `.env` (`SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `SUPABASE_BUCKET`). The key is never printed. Never commit `.env`.

## Commands (from the repository root)
```bash
python3 scripts/migrate.py --status
```
```bash
python3 scripts/migrate.py --dry-run
```
```bash
python3 scripts/migrate.py
```
Restart the backend after a migration. It reads some files (users, for example) once and keeps them in memory.

## Writing a new migration
1. Copy the next free number: `migrations/0004_<what_it_does>.py`.
2. Write `up(store)` using the store helpers:

   | Helper | Does |
   |---|---|
   | `store.list(prefix="")` | names of the files in the bucket |
   | `store.exists(name)` | whether a file exists |
   | `store.read_json(name)` / `store.read_text(name)` | contents, or `None` when missing |
   | `store.write_json(name, value)` / `store.write_text(name, text)` | upload (checks the text is valid JSON, skips if unchanged, backs up the old version) |

3. Make it safe to rerun: check before adding, and never wipe live data such as `incidents.json` or `subscriptions.json`.
4. Run `--dry-run`, then run it for real, and commit the migration file in the same PR as the code that needs it.

Example: add a field with a default to every shelter.
```python
def up(store):
    shelters = store.read_json("shelters.json") or []
    for shelter in shelters:
        shelter.setdefault("accessible", False)
    store.write_json("shelters.json", shelters)
```

## Applied so far
| Migration | What it did |
|---|---|
| `0001_seed_missing_files` | Uploaded the seed files the bucket was missing: `users`, `teams`, `supplies`, `volunteers`, `alert-rules`. Existing files were left alone. |
| `0002_islamabad_sectors` | Replaced areas, shelters, alert rules and teams with the 42 Islamabad sectors, and removed baselines, subscriptions and alerts for the old Swat–Kabul areas. |
| `0003_model_school_shelters` | Replaced the placeholder shelters with the 93 government model schools and colleges from OpenStreetMap (`scripts/build_shelters.py`). All start as UNCONFIRMED. |
| `0004_city_shelter_candidates` | Added 22 mapped school candidates across Dera Ismail Khan, Jhang, Muzaffargarh, Sukkur, Dadu and Hyderabad while preserving any existing staff status. All start as UNCONFIRMED. |
| `0005_expand_city_shelter_candidates` | Added 148 more mapped school candidates across nine cities, including the first 13 Nowshera entries, while preserving staff status. All start as UNCONFIRMED. |
| `0006_remove_unlabeled_areas` | Removed 44 Union Council areas with placeholder names, moved linked shelters to the nearest named area in the same city, and removed their flow baselines. Shelter records and statuses were preserved. |

## Undoing a migration
There is no automatic `down`. Copy the file back from `backups/<timestamp>/` with a new migration, or in the Supabase dashboard (Storage → floodwatch-data).
