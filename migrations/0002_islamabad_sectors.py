"""
File:    0002_islamabad_sectors.py
Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
Purpose: Move the monitored areas from the Swat–Kabul corridor to the Islamabad sectors.

Replaces areas, shelters, alert rules and teams with the seed files in data/ (the old
versions are backed up by the runner), and removes baselines, subscriptions and alerts
that belong to areas which no longer exist. Incidents, supplies and users are kept.
"""

import json
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
REPLACED = ["areas.json", "shelters.json", "alert-rules.json", "teams.json"]
CLEANED = ["baselines.json", "subscriptions.json", "alerts.json"]


def up(store):
    for name in REPLACED:
        store.write_text(name, (DATA_DIR / name).read_text(encoding="utf-8"))
    area_ids = {area["id"] for area in json.loads((DATA_DIR / "areas.json").read_text(encoding="utf-8"))}
    for name in CLEANED:
        rows = store.read_json(name)
        if rows is None:
            continue
        kept = [row for row in rows if row.get("areaId") in area_ids]
        if len(kept) != len(rows):
            store.write_json(name, kept)
