"""
File:    0003_model_school_shelters.py
Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
Purpose: Replace the placeholder shelters with Islamabad's government model schools and colleges.

The list in data/shelters.json is built by scripts/build_shelters.py from OpenStreetMap
(© OpenStreetMap contributors, ODbL). Every school starts as UNCONFIRMED with no status
time; staff set the real status on the Admin page. The old file is backed up by the runner.
"""

from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "data"


def up(store):
    store.write_text("shelters.json", (DATA_DIR / "shelters.json").read_text(encoding="utf-8"))
