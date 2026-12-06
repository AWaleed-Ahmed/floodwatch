"""Remove areas without a usable name and keep their shelter records in the same city."""

import math
import re


UNNAMED = re.compile(r"^Unlabeled UC(?:\s|$)", re.IGNORECASE)


def distance_km(left, right):
    """Great-circle distance between two latitude/longitude points."""
    lat1, lon1 = math.radians(float(left["latitude"])), math.radians(float(left["longitude"]))
    lat2, lon2 = math.radians(float(right["latitude"])), math.radians(float(right["longitude"]))
    delta_lat, delta_lon = lat2 - lat1, lon2 - lon1
    value = math.sin(delta_lat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(delta_lon / 2) ** 2
    return 6371.0 * 2 * math.asin(math.sqrt(value))


def up(store):
    areas = store.read_json("areas.json") or []
    removed = [area for area in areas if UNNAMED.match(str(area.get("name", "")).strip())]
    if not removed:
        return

    removed_ids = {area["id"] for area in removed}
    old_areas = {area["id"]: area for area in areas}
    remaining = [area for area in areas if area["id"] not in removed_ids]
    by_city = {}
    for area in remaining:
        by_city.setdefault(area.get("city"), []).append(area)

    # Resolve each removed area once so every linked shelter uses the closest named
    # area in the same city. Its coordinates, name, and staff status stay intact.
    replacement = {}
    for area in removed:
        candidates = by_city.get(area.get("city"), [])
        if not candidates:
            raise ValueError(f"No named area remains in {area.get('city')!r} for {area['id']}")
        replacement[area["id"]] = min(
            candidates,
            key=lambda candidate: distance_km(area, candidate),
        )["id"]

    store.write_json("areas.json", remaining)

    shelters = store.read_json("shelters.json")
    if shelters is not None:
        changed = False
        for shelter in shelters:
            old_id = shelter.get("areaId")
            if old_id in removed_ids:
                shelter["areaId"] = replacement[old_id]
                changed = True
        if changed:
            store.write_json("shelters.json", shelters)

    baselines = store.read_json("baselines.json")
    if baselines is not None:
        kept_baselines = [row for row in baselines if row.get("areaId") not in removed_ids]
        if len(kept_baselines) != len(baselines):
            store.write_json("baselines.json", kept_baselines)
