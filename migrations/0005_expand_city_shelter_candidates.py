"""
File:    0005_expand_city_shelter_candidates.py
Purpose: Add more mapped school candidates, including Nowshera, without replacing staff status changes.

Every new location is UNCONFIRMED and must be checked by local responders before it is treated as an
available emergency shelter. The IDs are OpenStreetMap element IDs; data is © OpenStreetMap contributors,
available under the ODbL.
"""

import json
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "data"


def up(store):
    shelters = store.read_json("shelters.json") or []
    known_ids = {shelter["id"] for shelter in shelters}
    candidates = json.loads((DATA_DIR / "city-shelter-candidates.json").read_text(encoding="utf-8"))
    for shelter in candidates:
        if shelter["id"] not in known_ids:
            shelters.append(shelter)
            known_ids.add(shelter["id"])
    shelters.sort(key=lambda shelter: (shelter["areaId"], shelter["name"]))
    store.write_json("shelters.json", shelters)
