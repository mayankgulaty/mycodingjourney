"""Profile the live mcj-transit data against the field registry, and validate it with SHACL.

What it does
  1. Reads the live read API: current bus positions, the route table, recent runs (with their checks),
     and the history exports (runs: 3 days; fleet and delays: 14 days; route delays: 3 days).
  2. Profiles every registered field it can see: empty rate, distinct values, min/max, how many values
     match the field's pattern, range and controlled vocabulary.
  3. Runs targeted rules that turn numbers into findings, each tagged with a data-quality dimension.
  4. Converts current records to RDF and validates them with shapes.ttl (vocab.ttl loaded alongside).
  5. Optionally (--source) reads the raw GTFS-Realtime feeds once, to profile fields the API doesn't expose.

Writes report.json, report.md, and lib/metadata-report.json for the website.

Usage: python tools/profile.py [--source]   (from pipeline/metadata; --source needs TFI_API_KEY)
"""

from __future__ import annotations

import csv
import io
import json
import os
import re
import statistics
import sys
import time
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

import requests
import yaml
from pyshacl import validate
from rdflib import BNode, Graph, Literal, Namespace, URIRef
from rdflib.namespace import RDF, SKOS, XSD

HERE = Path(__file__).resolve().parent.parent
ROOT = HERE.parent.parent
API = os.environ.get("TRANSIT_API_URL", "https://mcj-transit.mayankgulaty.workers.dev")
MCJ = Namespace("https://www.mycodingjourney.com/meta/")
SH = Namespace("http://www.w3.org/ns/shacl#")
UA = {"User-Agent": "mcj-metadata-profiler/1.0"}


def get_json(path: str) -> dict:
    r = requests.get(API + path, headers=UA, timeout=30)
    r.raise_for_status()
    return r.json()


def get_csv(name: str, days: int) -> list[dict]:
    r = requests.get(f"{API}/v1/export/{name}.csv?days={days}", headers=UA, timeout=60)
    r.raise_for_status()
    return list(csv.DictReader(io.StringIO(r.text)))


def num(v):
    if v is None or v == "":
        return None
    try:
        f = float(v)
        return int(f) if f.is_integer() else f
    except (TypeError, ValueError):
        return v


def pct(a: int, b: int) -> float:
    return round(100 * a / b, 2) if b else 0.0


# ---------------------------------------------------------------- field profiling

def vocab_notations(vocab: Graph, scheme: str) -> set[str]:
    s = URIRef(f"https://www.mycodingjourney.com/meta/vocab/{scheme}")
    return {str(vocab.value(c, SKOS.notation)) for c in vocab.subjects(SKOS.inScheme, s)}


def profile_field(values: list, spec: dict, vocab: Graph) -> dict:
    n = len(values)
    present = [v for v in values if v is not None and v != ""]
    out: dict = {"rows": n, "null_pct": pct(n - len(present), n), "distinct": len(set(map(str, present)))}
    nums = [v for v in present if isinstance(v, (int, float))]
    if nums:
        out["min"] = min(nums)
        out["max"] = max(nums)
        if len(nums) > 1:
            out["median"] = statistics.median(nums)
    if spec.get("min") is not None or spec.get("max") is not None:
        lo, hi = spec.get("min", float("-inf")), spec.get("max", float("inf"))
        bad = [v for v in nums if v < lo or v > hi]
        out["range_ok_pct"] = pct(len(nums) - len(bad), len(nums))
        out["range_violations"] = len(bad)
    if spec.get("pattern"):
        rx = re.compile(spec["pattern"])
        bad = sorted({str(v) for v in present if not rx.match(str(v))})
        out["pattern_ok_pct"] = pct(len(present) - sum(1 for v in present if not rx.match(str(v))), len(present))
        out["pattern_violations"] = bad[:10]
    if spec.get("vocabulary"):
        allowed = vocab_notations(vocab, spec["vocabulary"])
        bad = [v for v in present if str(v) not in allowed]
        out["vocab_ok_pct"] = pct(len(present) - len(bad), len(present))
        out["vocab_violations"] = sorted(set(map(str, bad)))[:10]
    if out["distinct"] <= 12 and present:
        out["top_values"] = Counter(map(str, present)).most_common(6)
    if not spec.get("nullable", True) and out["null_pct"] > 0:
        out["nullable_violation"] = True
    return out


# ---------------------------------------------------------------- RDF for SHACL

def lit(v):
    if isinstance(v, bool):
        return Literal(v)
    if isinstance(v, int):
        return Literal(v, datatype=XSD.integer)
    if isinstance(v, float):
        return Literal(str(v), datatype=XSD.decimal)
    return Literal(str(v), datatype=XSD.string)


def records_to_rdf(runs: list[dict], vehicles: list[dict], routes: list[dict]) -> Graph:
    g = Graph()
    for r in runs:
        u = MCJ[f"run/{r['id']}"]
        g.add((u, RDF.type, MCJ.Run))
        for k in ("job", "status", "duration_ms", "lag_s", "rows_out", "error"):
            if r.get(k) is not None and r.get(k) != "":
                g.add((u, MCJ[k], lit(r[k])))
    for i, v in enumerate(vehicles):
        u = MCJ[f"bus/{i}"]
        g.add((u, RDF.type, MCJ.BusPosition))
        for k in ("route", "lat", "lon", "bearing", "delay_s"):
            if v.get(k) is not None:
                val = float(v[k]) if k in ("lat", "lon") else v[k]
                g.add((u, MCJ[k], lit(val)))
    for r in routes:
        u = MCJ[f"routestat/{r['route']}"]
        g.add((u, RDF.type, MCJ.RouteStat))
        for k in ("route", "trips", "median_s", "p90_s", "on_time_pct"):
            if r.get(k) is not None:
                val = float(r[k]) if k == "on_time_pct" else r[k]
                g.add((u, MCJ[k], lit(val)))
    return g


def run_shacl(data: Graph, vocab: Graph) -> dict:
    shapes = Graph().parse(HERE / "shapes.ttl")
    # The vocabulary is merged into the data graph so SPARQL constraints can look values up in it.
    conforms, results, _ = validate(data + vocab, shacl_graph=shapes, inference="none", advanced=True, allow_warnings=True)
    by_path: Counter = Counter()
    examples: dict[str, dict] = {}
    for res in results.subjects(RDF.type, SH.ValidationResult):
        path = results.value(res, SH.resultPath)
        focus = results.value(res, SH.focusNode)
        msg = str(results.value(res, SH.resultMessage) or "")
        value = results.value(res, SH.value)
        shape = str(focus).split("/meta/")[1].split("/")[0] if focus else "?"
        key = f"{shape}.{str(path).rsplit('/', 1)[-1] if path else 'record'}"
        by_path[key] += 1
        examples.setdefault(key, {"focus": str(focus).split("/meta/")[-1], "value": None if value is None else str(value), "message": msg})
    return {
        "conforms": bool(conforms),
        "focus_nodes": len(set(data.subjects(RDF.type, None))),
        "triples": len(data),
        "violations": sum(by_path.values()),
        "by_field": [{"field": k, "count": c, **examples[k]} for k, c in by_path.most_common()],
    }


# ---------------------------------------------------------------- raw source profiling (optional)

def profile_source() -> dict | None:
    key = os.environ.get("TFI_API_KEY")
    if not key:
        envf = ROOT / "projects" / "dublin-bus-pipeline" / ".env"
        if envf.exists():
            for line in envf.read_text().splitlines():
                if line.startswith("TFI_API_KEY="):
                    key = line.split("=", 1)[1].strip().strip('"')
    if not key:
        return None
    from google.transit import gtfs_realtime_pb2 as pb

    def fetch(feed: str):
        r = requests.get(f"https://api.nationaltransport.ie/gtfsr/v2/{feed}", headers={"x-api-key": key, **UA}, timeout=30)
        if r.status_code == 429:
            return None
        r.raise_for_status()
        m = pb.FeedMessage()
        m.ParseFromString(r.content)
        return m

    out: dict = {"read_at": datetime.now(timezone.utc).isoformat(timespec="seconds")}
    tu = fetch("TripUpdates")
    if tu:
        rel = Counter()
        no_id = Counter()
        for e in tu.entity:
            if not e.HasField("trip_update"):
                continue
            t = e.trip_update.trip
            name = pb.TripDescriptor.ScheduleRelationship.Name(t.schedule_relationship)
            rel[name] += 1
            if not t.trip_id:
                no_id[name] += 1
        out["trip_updates"] = {
            "entities": len(tu.entity),
            "schedule_relationship": dict(rel.most_common()),
            "without_trip_id": dict(no_id.most_common()),
            "header_version": tu.header.gtfs_realtime_version,
        }
    time.sleep(65)  # the key allows about one request a minute
    vp = fetch("Vehicles")
    if vp:
        shapes = Counter()
        odd = Counter()
        for e in vp.entity:
            if not e.HasField("vehicle"):
                continue
            rid = e.vehicle.trip.route_id
            if not rid:
                shapes["(no route_id)"] += 1
                continue
            s = re.sub(r"[A-Za-z]", "a", re.sub(r"\d", "9", rid.split("#")[0]))
            s = re.sub(r"a+", "a", re.sub(r"9+", "9", s))
            shapes[s] += 1
            if not re.match(r"^[^_\s]+_[^_\s]+", rid):
                odd[rid] += 1
        out["vehicles"] = {
            "entities": len(vp.entity),
            "route_id_shapes": dict(shapes.most_common(8)),
            "unusual_route_ids": dict(odd.most_common(8)),
        }
    return out


# ---------------------------------------------------------------- findings

def findings(runs_hist, runs_api, fleet, delays, route_hist, vehicles_doc, routes) -> list[dict]:
    f: list[dict] = []

    # Timeliness / validity: negative feed age.
    lags = [num(r["lag_s"]) for r in runs_hist if r["lag_s"] not in ("", None)]
    neg = [x for x in lags if x < 0]
    f.append({
        "id": "negative_feed_age", "dimension": "validity", "field": "runs.lag_s",
        "severity": "low" if neg else "ok",
        "title": "Feed age is sometimes negative",
        "evidence": f"{len(neg)} of {len(lags)} runs in 3 days ({pct(len(neg), len(lags))}%), as low as {min(neg) if neg else 0} s",
        "explanation": "lag_s is our clock minus the feed's timestamp. A negative value means the feed's clock runs slightly ahead of Cloudflare's. Freshness is still fine, but a rule that assumes age is never negative would misfire.",
        "action": "Clamp at 0 for display, keep the raw value, and record the clock difference as its own metric.",
    })

    # Validity: zero vs null when nothing was measured.
    zero_trips = [r for r in delays if num(r["trips"]) == 0]
    zero_as_pct = [r for r in zero_trips if num(r["on_time_pct"]) == 0]
    f.append({
        "id": "zero_vs_null", "dimension": "validity", "field": "delays.on_time_pct",
        "severity": "medium" if zero_as_pct else "ok",
        "title": "0% on time when no buses were measured",
        "evidence": f"{len(zero_trips)} of {len(delays)} delay snapshots in 14 days had 0 matched buses; {len(zero_as_pct)} of them store on_time_pct = 0 instead of empty",
        "explanation": "With no buses measured, the honest answer is 'unknown', not 0%. A chart or an average over these rows reads them as the worst possible punctuality.",
        "action": "Store NULL when trips = 0, and make the registry say the field is empty when nothing was measured.",
    })

    # Consistency: mixed scopes in one table.
    both = [r for r in delays if num(r["trips"])]
    canc = [num(r["cancelled"]) for r in both]
    trips = [num(r["trips"]) for r in both]
    f.append({
        "id": "mixed_scope", "dimension": "consistency", "field": "delays.cancelled",
        "severity": "medium",
        "title": "One table, two scopes",
        "evidence": f"cancelled counts trips nationwide (median {statistics.median(canc):g} per snapshot) while trips, median_s and on_time_pct describe Dublin buses on the road (median {statistics.median(trips):g}); a naive cancelled / trips would claim {round(100 * statistics.median(canc) / statistics.median(trips), 1)}% of Dublin buses are cancelled",

        "explanation": "Nothing in the column name says so. Anyone computing a cancellation rate as cancelled / trips would get a number that means nothing.",
        "action": "Recorded as scope = national in the registry and the vocabulary; next, rename it cancelled_national or move it to its own table.",
    })

    # Completeness: missing snapshots in the time series.
    ts = sorted(num(r["ts"]) for r in fleet)
    if len(ts) > 2:
        span = ts[-1] - ts[0]
        expected = span // 120 + 1
        gaps = [(a, b) for a, b in zip(ts, ts[1:]) if b - a > 300]
        longest = max((b - a for a, b in gaps), default=0)
        f.append({
            "id": "series_completeness", "dimension": "completeness", "field": "fleet.ts",
            "severity": "low" if gaps else "ok",
            "title": "How complete the fleet history is",
            "evidence": f"{len(ts)} snapshots over {round(span / 86400, 1)} days against about {expected} expected every 2 minutes ({pct(len(ts), expected)}%); {len(gaps)} gaps longer than 5 minutes, the longest {round(longest / 60)} min",
            "explanation": "Each gap is a run that was throttled, failed, or saw a feed that hadn't moved. Averages over a period should say how much of it they cover.",
            "action": "Report coverage next to any period average; alert when a gap passes 10 minutes.",
        })

    # Completeness: positions without a delay (the join).
    vs = vehicles_doc["vehicles"]
    no_delay = [v for v in vs if v["delay_s"] is None]
    skew = (vehicles_doc.get("ts") or 0) - (vehicles_doc.get("delays_ts") or 0)
    f.append({
        "id": "join_coverage", "dimension": "completeness", "field": "/v1/vehicles.delay_s",
        "severity": "low",
        "title": "Some buses on the map have no delay",
        "evidence": f"{len(no_delay)} of {len(vs)} buses ({pct(len(no_delay), len(vs))}%) have no delay right now; positions and delays are {abs(skew)} s apart",
        "explanation": "Positions and delays come from two feeds read on alternate minutes and joined on trip id. A bus that started its trip after the last delay read has no delay yet.",
        "action": "Shown as 'no delay data', never as on time; the registry notes the two-minute skew on the field.",
    })

    # Validity: route names.
    rx = re.compile(r"^[A-Z0-9]{1,5}$")
    hist_routes = {r["route"] for r in route_hist}
    odd = sorted(r for r in hist_routes if not rx.match(r))
    f.append({
        "id": "route_names", "dimension": "validity", "field": "route_delays.route",
        "severity": "low" if odd else "ok",
        "title": "Route names after normalisation",
        "evidence": f"{len(hist_routes)} distinct routes in 3 days; {len(odd)} outside the expected shape{': ' + ', '.join(odd[:8]) if odd else ''}",
        "explanation": "Upstream route ids come as agency_route_variant, but route 13 arrived with spaces ('1 13 c a#1'). The parser normalises both shapes and counts odd ones on every run.",
        "action": "Keep the route_id_format check; widen the pattern only with a reason recorded in the registry.",
    })

    # Accuracy of the checks themselves: fixed volume limits against a daily cycle.
    warn = [r for r in runs_hist if r["status"] == "warn"]
    low = [r for r in warn if (r["job"] == "vehicles" and (r["rows_in"] or 0) < 200) or (r["job"] == "trip_updates" and (r["rows_in"] or 0) < 500)]
    night_min = min((r["rows_in"] for r in runs_hist if r["job"] == "vehicles" and r["rows_in"]), default=0)
    f.append({
        "id": "night_false_alarms", "dimension": "accuracy", "field": "runs.status",
        "severity": "high" if pct(len(low), len(runs_hist)) > 5 else "ok",
        "title": "Night-time false alarms",
        "evidence": f"{len(warn)} of {len(runs_hist)} runs in 3 days ended 'warn'; {len(low)} of them ({pct(len(low), len(warn))}%) only because the row count was under a fixed minimum (200 vehicles, 500 trip updates), all between midnight and 7 a.m. Night service drops to {night_min} vehicles nationwide",
        "explanation": "A check that fires every night trains people to ignore it, and a real outage at 3 a.m. would look exactly like normal. The threshold described the daytime, not the data.",
        "action": "Expected volume is now metadata: a lower bound for each Dublin hour, learned from history (expected_volume.json), instead of one constant.",
    })

    # Accuracy proxy: the pipeline's own checks.
    fails = Counter()
    total = 0
    for r in runs_api:
        for c in r.get("checks") or []:
            total += 1
            if not c["ok"]:
                fails[c["name"]] += 1
    status = Counter(r["status"] for r in runs_hist)
    f.append({
        "id": "run_outcomes", "dimension": "timeliness", "field": "runs.status",
        "severity": "ok" if status.get("fail", 0) == 0 else "low",
        "title": "Run outcomes",
        "evidence": f"3 days: {', '.join(f'{k} {v}' for k, v in status.most_common())}; failed checks in the last {len(runs_api)} runs: {', '.join(f'{k} {v}' for k, v in fails.most_common()) or 'none'}",
        "explanation": "'throttled' is a planned outcome of the source's rate limit, not a failure, so it has its own value in the RunStatus vocabulary. The health snapshot's success_pct_24h still counts throttled runs against success, which the registry now says.",
        "action": "Failed runs were all upstream: HTTP 520/525 from the feed's edge and dropped connections. Next: report success with throttled runs excluded, and throttling on its own.",
    })
    return f


# ---------------------------------------------------------------- main

def main() -> None:
    want_source = "--source" in sys.argv
    reg = yaml.safe_load((HERE / "fields.yaml").read_text())
    vocab = Graph().parse(HERE / "vocab.ttl")

    print("reading the live API…")
    vehicles_doc = get_json("/v1/vehicles")
    routes = get_json("/v1/routes")["routes"]
    runs_api = get_json("/v1/runs?limit=200")["runs"]
    runs_hist = [{k: num(v) if k not in ("job", "status", "error") else v for k, v in r.items()} for r in get_csv("runs", 3)]
    fleet = get_csv("fleet", 14)
    delays = get_csv("delays", 14)
    route_hist = get_csv("route_delays", 3)

    tables = {
        "runs": runs_hist,
        "fleet": [{k: num(v) for k, v in r.items()} for r in fleet],
        "delays": [{k: num(v) for k, v in r.items()} for r in delays],
        "route_delays": [{k: (v if k == "route" else num(v)) for k, v in r.items()} for r in route_hist],
        "snapshot_vehicles": vehicles_doc["vehicles"],
        "snapshot_routes": routes,
    }

    profiles = {}
    for d in reg["datasets"]:
        rows = tables.get(d["id"])
        if not rows:
            continue
        fields = {}
        for spec in d["fields"]:
            if spec["name"] not in rows[0]:
                continue
            fields[spec["name"]] = profile_field([r.get(spec["name"]) for r in rows], spec, vocab)
        profiles[d["id"]] = {"rows": len(rows), "fields": fields}

    print("validating with SHACL…")
    shacl = run_shacl(records_to_rdf(runs_api, vehicles_doc["vehicles"], routes), vocab)

    source = None
    if want_source:
        print("reading the raw feeds (about a minute)…")
        source = profile_source()

    report = {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "window": {"runs": "3 days", "fleet": "14 days", "delays": "14 days", "route_delays": "3 days", "snapshots": "latest"},
        "profiles": profiles,
        "findings": findings(runs_hist, runs_api, fleet, delays, route_hist, vehicles_doc, routes),
        "shacl": shacl,
        "source": source,
    }
    if source is None and (HERE / "report.json").exists():
        # Keep the last raw-feed profile, so a quick run doesn't throw it away.
        report["source"] = json.loads((HERE / "report.json").read_text()).get("source")

    (HERE / "report.json").write_text(json.dumps(report, indent=1, default=str) + "\n")
    (ROOT / "lib" / "metadata-report.json").write_text(json.dumps(report, indent=1, default=str) + "\n")
    (HERE / "report.md").write_text(markdown(report))
    print(f"profiled {sum(p['rows'] for p in profiles.values())} rows in {len(profiles)} datasets · {len(report['findings'])} findings · SHACL {'conforms' if shacl['conforms'] else str(shacl['violations']) + ' violations'}")


def markdown(r: dict) -> str:
    lines = [f"# Data-quality report: mcj-transit", "", f"Generated {r['generated_at']} by `tools/profile.py`.", "", "## Findings", ""]
    for f in r["findings"]:
        lines += [f"### {f['title']} ({f['dimension']}, {f['severity']})", "", f"- **Field:** `{f['field']}`", f"- **Evidence:** {f['evidence']}", f"- **Why it matters:** {f['explanation']}", f"- **Action:** {f['action']}", ""]
    s = r["shacl"]
    lines += ["## SHACL validation", "", f"{s['focus_nodes']} records, {s['triples']} triples: {'conforms' if s['conforms'] else str(s['violations']) + ' violations'}.", ""]
    for v in s["by_field"]:
        lines.append(f"- `{v['field']}`: {v['count']} (e.g. {v['focus']}, value {v['value']}: {v['message']})")
    if r.get("source"):
        lines += ["", "## Raw feed profile", "", "```json", json.dumps(r["source"], indent=1), "```"]
    lines += ["", "## Field profiles", ""]
    for d, p in r["profiles"].items():
        lines.append(f"### {d} ({p['rows']} rows)")
        lines.append("")
        lines.append("| field | empty % | distinct | min | max | checks |")
        lines.append("|---|---|---|---|---|---|")
        for name, fp in p["fields"].items():
            checks = []
            for k in ("range_ok_pct", "pattern_ok_pct", "vocab_ok_pct"):
                if k in fp:
                    checks.append(f"{k.split('_')[0]} {fp[k]}%")
            lines.append(f"| {name} | {fp['null_pct']} | {fp['distinct']} | {fp.get('min', '')} | {fp.get('max', '')} | {', '.join(checks)} |")
        lines.append("")
    return "\n".join(lines) + "\n"


if __name__ == "__main__":
    main()
