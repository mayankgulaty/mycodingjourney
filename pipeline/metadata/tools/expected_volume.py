"""Learn the expected feed volume for each hour of the Dublin day, from the pipeline's own history.

The row_count_in_range checks used one fixed minimum all day (200 vehicles, 500 trip updates), so every
night-time run warned: about a quarter of all runs. Volume follows the timetable, so the minimum should too.

For each Dublin hour (0 to 23) the lower bound is half the 5th percentile of what was seen in that hour:
  vehicles      from fleet.national, 14 days, a reading every 2 minutes
  trip_updates  from runs.rows_in,   3 days (the export's limit), a reading every 2 minutes
Half the 5th percentile still catches an outage (the count collapses to near zero) without firing on a
quiet night. The pipeline reads the result, expected_volume.json, at build time. Re-run monthly, or
after a timetable change.

Usage: python tools/expected_volume.py   (from pipeline/metadata)
"""

from __future__ import annotations

import csv
import io
import json
import math
import os
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

import requests

HERE = Path(__file__).resolve().parent.parent
API = os.environ.get("TRANSIT_API_URL", "https://mcj-transit.mayankgulaty.workers.dev")
UA = {"User-Agent": "mcj-metadata-profiler/1.0"}
DUBLIN = ZoneInfo("Europe/Dublin")
FLOOR = {"vehicles": 5, "trip_updates": 20}  # never expect less than this, even at 4 a.m.


def rows(name: str, days: int) -> list[dict]:
    r = requests.get(f"{API}/v1/export/{name}.csv?days={days}", headers=UA, timeout=60)
    r.raise_for_status()
    return list(csv.DictReader(io.StringIO(r.text)))


def p5(xs: list[int]) -> float:
    xs = sorted(xs)
    return xs[max(0, math.ceil(0.05 * len(xs)) - 1)]


def hour(ts_s: int) -> int:
    return datetime.fromtimestamp(ts_s, DUBLIN).hour


def main() -> None:
    by_hour: dict[str, dict[int, list[int]]] = {"vehicles": defaultdict(list), "trip_updates": defaultdict(list)}
    for r in rows("fleet", 14):
        by_hour["vehicles"][hour(int(r["ts"]))].append(int(r["national"]))
    for r in rows("runs", 3):
        if r["job"] == "trip_updates" and r["rows_in"] and r["status"] != "fail":
            by_hour["trip_updates"][hour(int(r["started_at"]) // 1000)].append(int(r["rows_in"]))

    out = {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "method": "per Dublin hour: max(floor, 0.5 x 5th percentile of observed rows)",
        "source": {"vehicles": "fleet.national, 14 days", "trip_updates": "runs.rows_in, 3 days"},
        "min_rows": {},
        "observed_p5": {},
    }
    for job, hours in by_hour.items():
        mins, obs = [], []
        for h in range(24):
            xs = hours.get(h) or []
            q = p5(xs) if xs else 0
            obs.append(q)
            mins.append(max(FLOOR[job], math.floor(0.5 * q)))
        out["min_rows"][job] = mins
        out["observed_p5"][job] = obs
    (HERE / "expected_volume.json").write_text(json.dumps(out, indent=1) + "\n")
    for job in out["min_rows"]:
        print(job, "min by hour:", out["min_rows"][job])


if __name__ == "__main__":
    main()
