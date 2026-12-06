#!/usr/bin/env python3
"""Builds data/shelters.json from mapped school locations.

Usage (from the repository root):
    python3 scripts/build_shelters.py            # asks the Overpass API
    python3 scripts/build_shelters.py osm.json   # uses saved Overpass answers (one or more files)

Keeps Federal Government, Islamabad Model and CDA model schools and colleges that lie within 2.5 km of one of the sectors in
data/areas.json. It also merges the reviewed city-shelter-candidates.json list and tidies a few spelling mistakes in the names.
Every entry starts as UNCONFIRMED. Data © OpenStreetMap
contributors (ODbL).
"""

import json
import math
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OVERPASS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]
QUERY = (
    '[out:json][timeout:80];'
    '(nwr["name"~"model (school|college|schoo)|IMCB|IMCG|IMSB|IMSG|IMSC",i](33.55,72.75,33.80,73.25););'
    'out center tags;'
)
GOVERNMENT = re.compile(r"(isl?amabad|federal government|^fg|^cda|shaheed)\b.*\bmodel\b|^imc[bg]\b", re.I)
NOT_A_BUILDING = ("highway", "leisure", "landuse")
FORMER = re.compile(r"\(former\)", re.I)
SECTOR_IN_NAME = re.compile(r"\b([D-I])-/?(\d{1,2})(?:/\d)?\b", re.I)
MAX_KM = 2.5
SAME_PLACE_KM = 0.5
SAME_BUILDING_KM = 0.025
BASE_NAME_DROP = re.compile(r"\b[D-I]-\d{1,2}(/\d(-\d)?)?\b|blended (e-)?learning|[^a-z0-9 ]", re.I)
FIXES = [
    (r"\bIsalamabad\b", "Islamabad"),
    (r"\bSchoo\b", "School"),
    (r"\bSchoold\b", "School"),
    (r"Model for School", "Model School"),
    (r"\bGirl\b", "Girls"),
    (r"\bNo ?# ?(\d)", r"No. \1"),
    (r"\bNo\.(\d)", r"No. \1"),
    (r"\bFor (Boys|Girls|Men|Women)\b", r"for \1"),
    (r"\bfor boys\b", "for Boys"),
    (r"\bschool\b", "School"),
    (r"\bmodel\b", "Model"),
    (r"^Model School", "Islamabad Model School"),
    (r"G-/8/4", "G-8/4"),
    (r"\s+Islamabad$", ""),
    (r"\s{2,}", " "),
]
SMALL = {"for", "of", "and", "no", "no."}


def fetch():
    """Asks the Overpass mirrors in turn, backing off when they are busy."""
    body = urllib.parse.urlencode({"data": QUERY}).encode()
    for attempt in range(4):
        for url in OVERPASS:
            request = urllib.request.Request(url, body, {"User-Agent": "FloodWatch-student-prototype/1.0"})
            try:
                with urllib.request.urlopen(request, timeout=90) as response:
                    return json.load(response)
            except (OSError, ValueError):
                continue
        time.sleep(20 * (attempt + 1))
    sys.exit("Overpass is busy. Try again later.")


def km(a_lat, a_lon, b_lat, b_lon):
    """Straight-line distance in kilometres (haversine)."""
    p1, p2 = math.radians(a_lat), math.radians(b_lat)
    dp, dl = p2 - p1, math.radians(b_lon - a_lon)
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(h))


def tidy(name):
    """Fixes all-capital names and spelling mistakes."""
    name = re.sub(r"^IMCB, (G-\d+/\d), ISLAMABAD$", r"Islamabad Model College for Boys \1", name.strip())
    letters = re.sub(r"\([^)]*\)", "", name)
    if letters.isupper() or letters.islower():
        words = name.lower().split()
        name = " ".join(w if i and w in SMALL else w.capitalize() for i, w in enumerate(words))
        name = re.sub(r"\(([\w-]+)\)", lambda m: "(" + m.group(1).upper() + ")", name)
    for pattern, replacement in FIXES:
        name = re.sub(pattern, replacement, name)
    return name.strip(" ,")


def base_name(name):
    """The name without sector codes, punctuation or campus labels, used to spot the same school twice."""
    return " ".join(BASE_NAME_DROP.sub(" ", name).lower().split())


def rank(element):
    """Prefers entries tagged as a school, then school buildings, then ways over single points."""
    tags = element.get("tags", {})
    return ("amenity" not in tags, "building" not in tags, element["type"] != "way", element["id"])


def sector_for(name, lat, lon, areas):
    """The sector named in the school's name, otherwise the nearest sector centre."""
    match = SECTOR_IN_NAME.search(name)
    if match:
        named = (match.group(1).upper() + "-" + match.group(2)).lower()
        area = next((a for a in areas if a["id"] == named), None)
        if area and km(lat, lon, area["latitude"], area["longitude"]) <= MAX_KM:
            return area
    nearest = min(areas, key=lambda a: km(lat, lon, a["latitude"], a["longitude"]))
    return nearest if km(lat, lon, nearest["latitude"], nearest["longitude"]) <= MAX_KM else None


def main():
    if len(sys.argv) > 1:
        answer = {"elements": [e for path in sys.argv[1:] for e in json.loads(Path(path).read_text())["elements"]]}
    else:
        answer = fetch()
    areas = json.loads((ROOT / "data" / "areas.json").read_text())
    elements = sorted(answer["elements"], key=rank)
    shelters = []
    for element in elements:
        raw = element.get("tags", {}).get("name", "")
        tags = element.get("tags", {})
        if not GOVERNMENT.search(raw) or FORMER.search(raw) or any(key in tags for key in NOT_A_BUILDING):
            continue
        centre = element.get("center", element)
        lat, lon = round(centre["lat"], 5), round(centre["lon"], 5)
        name = tidy(raw)
        area = sector_for(name, lat, lon, areas)
        if area is None:
            continue
        if not SECTOR_IN_NAME.search(name):
            name += ", " + area["name"]
        duplicate = any(
            km(lat, lon, s["latitude"], s["longitude"]) <= SAME_BUILDING_KM
            or (base_name(s["name"]) == base_name(name) and km(lat, lon, s["latitude"], s["longitude"]) <= SAME_PLACE_KM)
            for s in shelters)
        if duplicate:
            continue
        shelters.append({
            "id": "sh-osm-" + element["type"][0] + str(element["id"]),
            "areaId": area["id"],
            "name": name,
            "latitude": lat,
            "longitude": lon,
            "status": "UNCONFIRMED",
            "contact": "",
            "capacity": 0,
            "sample": False,
            "statusUpdatedAt": None,
        })
    candidate_file = ROOT / "data" / "city-shelter-candidates.json"
    if candidate_file.exists():
        known_ids = {shelter["id"] for shelter in shelters}
        for shelter in json.loads(candidate_file.read_text(encoding="utf-8")):
            if shelter["id"] not in known_ids:
                shelters.append(shelter)
                known_ids.add(shelter["id"])
    shelters.sort(key=lambda s: (s["areaId"], s["name"]))
    lines = ",\n".join("  " + json.dumps(s, ensure_ascii=False) for s in shelters)
    (ROOT / "data" / "shelters.json").write_text("[\n" + lines + "\n]\n")
    print(f"{len(shelters)} shelter locations in {len({s['areaId'] for s in shelters})} areas")


if __name__ == "__main__":
    main()
