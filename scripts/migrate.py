#!/usr/bin/env python3
"""
File:    migrate.py
Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
Purpose: Apply numbered data migrations to the Supabase Storage bucket that holds FloodWatch's JSON files.

FloodWatch keeps its data as JSON files in a private Supabase Storage bucket, not in
Postgres tables, so `supabase db push` / `supabase migration` do not apply. This runner
does the same job for the bucket:

  * every migration is a file in migrations/ named NNNN_short_name.py with an up(store) function;
  * applied migrations are recorded in _migrations.json inside the bucket, so each runs once;
  * before a migration overwrites a file, the old version is copied to backups/<timestamp>/.

Usage (from the repository root):
  python3 scripts/migrate.py            apply every pending migration
  python3 scripts/migrate.py --status   list applied and pending migrations
  python3 scripts/migrate.py --dry-run  show what would change, write nothing

Settings come from the shared .env (SUPABASE_URL, SUPABASE_SERVICE_KEY, SUPABASE_BUCKET).
The key is never printed.
"""

import argparse
import importlib.util
import json
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MIGRATIONS_DIR = ROOT / "migrations"
LEDGER = "_migrations.json"


def read_env(path):
    """Read KEY=VALUE lines from .env without executing anything."""
    values = {}
    if not path.exists():
        return values
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        values[key.strip()] = value.strip().strip('"').strip("'")
    return values


class BucketStore:
    """Small client for one Supabase Storage bucket, passed to each migration."""

    def __init__(self, url, key, bucket, dry_run):
        self.base = url.rstrip("/") + "/storage/v1/object"
        self.key = key
        self.bucket = bucket
        self.dry_run = dry_run
        self.backup_prefix = "backups/" + datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ") + "/"
        self.changes = []

    def _request(self, method, path, body=None, headers=None):
        request = urllib.request.Request(self.base + path, data=body, method=method)
        request.add_header("Authorization", "Bearer " + self.key)
        request.add_header("apikey", self.key)
        for name, value in (headers or {}).items():
            request.add_header(name, value)
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                return response.status, response.read()
        except urllib.error.HTTPError as error:
            return error.code, error.read()

    def list(self, prefix=""):
        """Names of the files directly under prefix."""
        body = json.dumps({"prefix": prefix, "limit": 1000}).encode()
        status, data = self._request("POST", "/list/" + self.bucket, body, {"Content-Type": "application/json"})
        if status != 200:
            raise RuntimeError(f"Listing the bucket failed with HTTP {status}: {data[:200]!r}")
        return [item["name"] for item in json.loads(data) if item.get("id")]

    def read_text(self, name):
        """File contents, or None when the file does not exist."""
        status, data = self._request("GET", f"/{self.bucket}/{name}")
        if status in (400, 404):
            return None
        if status != 200:
            raise RuntimeError(f"Reading {name} failed with HTTP {status}")
        return data.decode("utf-8")

    def read_json(self, name):
        text = self.read_text(name)
        return None if text is None else json.loads(text)

    def exists(self, name):
        return self.read_text(name) is not None

    def write_text(self, name, text, backup=True):
        """Upload a file, backing up the version it replaces."""
        json.loads(text)
        old = self.read_text(name)
        if old == text:
            return
        self.changes.append(("update" if old is not None else "create", name))
        if self.dry_run:
            return
        if old is not None and backup:
            self._upload(self.backup_prefix + name, old)
        self._upload(name, text)

    def write_json(self, name, value, backup=True):
        self.write_text(name, json.dumps(value, ensure_ascii=False, indent=2) + "\n", backup)

    def _upload(self, name, text):
        status, data = self._request(
            "POST", f"/{self.bucket}/{name}", text.encode("utf-8"),
            {"Content-Type": "application/json", "x-upsert": "true"},
        )
        if status not in (200, 201):
            raise RuntimeError(f"Uploading {name} failed with HTTP {status}: {data[:200]!r}")


def load_migrations():
    migrations = []
    for path in sorted(MIGRATIONS_DIR.glob("[0-9][0-9][0-9][0-9]_*.py")):
        spec = importlib.util.spec_from_file_location(path.stem, path)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        if not callable(getattr(module, "up", None)):
            raise RuntimeError(f"{path.name} has no up(store) function")
        migrations.append((path.stem, module))
    ids = [mid[:4] for mid, _ in migrations]
    if len(ids) != len(set(ids)):
        raise RuntimeError("Two migrations share a number; renumber one of them")
    return migrations


def main():
    parser = argparse.ArgumentParser(description="Apply FloodWatch data migrations to Supabase Storage.")
    parser.add_argument("--status", action="store_true", help="list applied and pending migrations")
    parser.add_argument("--dry-run", action="store_true", help="show what would change without writing")
    args = parser.parse_args()

    env = read_env(ROOT / ".env")
    url, key = env.get("SUPABASE_URL"), env.get("SUPABASE_SERVICE_KEY")
    bucket = env.get("SUPABASE_BUCKET", "floodwatch-data")
    if not url or not key:
        sys.exit("SUPABASE_URL and SUPABASE_SERVICE_KEY must be set in .env")

    store = BucketStore(url, key, bucket, args.dry_run)
    ledger = store.read_json(LEDGER) or {"applied": []}
    applied = {entry["id"] for entry in ledger["applied"]}
    migrations = load_migrations()
    pending = [(mid, module) for mid, module in migrations if mid not in applied]

    print(f"Bucket: {bucket} ({len(applied)} applied, {len(pending)} pending)")
    if args.status:
        for mid, _ in migrations:
            print(("  [x] " if mid in applied else "  [ ] ") + mid)
        return

    for mid, module in pending:
        store.changes = []
        print(f"-> {mid}" + (" (dry run)" if args.dry_run else ""))
        module.up(store)
        for action, name in store.changes:
            print(f"     {action} {name}")
        if not store.changes:
            print("     no changes")
        if not args.dry_run:
            ledger["applied"].append({"id": mid, "at": datetime.now(timezone.utc).isoformat(timespec="seconds")})
            store.write_json(LEDGER, ledger, backup=False)
    if not pending:
        print("Nothing to do.")


if __name__ == "__main__":
    main()
