"""
File:    0001_seed_missing_files.py
Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
Purpose: Upload every seed file in data/ that the bucket does not have yet (users, teams, supplies, ...).

Files already in the bucket are left alone, so live data is never replaced by the seed.
"""

from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "data"


def up(store):
    for path in sorted(DATA_DIR.glob("*.json")):
        if not store.exists(path.name):
            store.write_text(path.name, path.read_text(encoding="utf-8"))
