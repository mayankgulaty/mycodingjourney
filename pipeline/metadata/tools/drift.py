"""Find drift between the field registry and what the pipeline really stores and serves,
and answer "if this field changes, what breaks?" from the knowledge graph.

Compares fields.yaml with:
  schema.sql             the table definitions in the repo
  the live D1 database   PRAGMA table_info, with --live (needs wrangler and CLOUDFLARE_ACCOUNT_ID)
  the live read API      the JSON keys each endpoint actually returns
  the CSV exports        their header rows

Change impact: a SPARQL property-path query over catalog.ttl (run build_graph.py first) walks
prov:wasDerivedFrom downstream from a field to every API field, endpoint and page that depends on it.

Usage (from pipeline/metadata):
  python tools/drift.py                       drift report + impact of every table field
  python tools/drift.py --live                also read the live D1 schema
  python tools/drift.py --impact delays.cancelled
"""

from __future__ import annotations

import csv
import io
import json
import os
import re
import subprocess
import sys
from pathlib import Path

import requests
import yaml
from rdflib import Graph, URIRef
from rdflib.namespace import DCTERMS, PROV, RDFS

HERE = Path(__file__).resolve().parent.parent
ROOT = HERE.parent.parent
API = os.environ.get("TRANSIT_API_URL", "https://mcj-transit.mayankgulaty.workers.dev")
UA = {"User-Agent": "mcj-metadata-profiler/1.0"}
MCJ = "https://www.mycodingjourney.com/meta/"

IMPACT = """
PREFIX prov: <http://www.w3.org/ns/prov#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX dct:  <http://purl.org/dc/terms/>
PREFIX mcj:  <https://www.mycodingjourney.com/meta/>
SELECT DISTINCT ?label ?service ?pageTitle WHERE {
  ?node prov:wasDerivedFrom+ ?field ;
        rdfs:label ?label ;
        dct:isPartOf ?service .
  OPTIONAL { ?page mcj:reads ?service ; dct:title ?pageTitle . }
}"""


def schema_sql_columns() -> dict[str, list[str]]:
    sql = (HERE.parent / "schema.sql").read_text()
    out: dict[str, list[str]] = {}
    for m in re.finditer(r"CREATE TABLE IF NOT EXISTS (\w+) \((.*?)\n\);", sql, re.S):
        cols = []
        for line in m.group(2).splitlines():
            line = line.strip()
            if not line or line.startswith(("--", "PRIMARY KEY")):
                continue
            cols.append(line.split()[0])
        out[m.group(1)] = cols
    return out


def live_d1_columns(tables: list[str]) -> dict[str, list[str]] | None:
    out = {}
    for t in tables:
        try:
            r = subprocess.run(
                ["npx", "wrangler", "d1", "execute", "mcj-transit", "--remote", "--json", "--command", f"PRAGMA table_info({t})"],
                cwd=HERE.parent, capture_output=True, text=True, timeout=120, check=True,
            )
            out[t] = [row["name"] for row in json.loads(r.stdout)[0]["results"]]
        except Exception as e:  # noqa: BLE001
            print(f"  live schema unavailable for {t}: {e}", file=sys.stderr)
            return None
    return out


def flatten_keys(obj, prefix="") -> set[str]:
    keys: set[str] = set()
    if isinstance(obj, dict):
        for k, v in obj.items():
            p = f"{prefix}.{k}" if prefix else k
            if isinstance(v, dict) and prefix == "":
                keys |= flatten_keys(v, p)
            else:
                keys.add(p)  # nested objects below the first level and lists count as one field
    return keys


def impact(g: Graph, field_id: str) -> dict:
    rows = list(g.query(IMPACT, initBindings={"field": URIRef(f"{MCJ}field/{field_id}")}))
    return {
        "field": field_id,
        "api_fields": sorted({f"{str(r.service).rsplit('/', 1)[-1]}:{r.label}" for r in rows}),
        "pages": sorted({str(r.pageTitle) for r in rows if r.pageTitle}),
    }


def main() -> None:
    reg = yaml.safe_load((HERE / "fields.yaml").read_text())
    g = Graph().parse(HERE / "catalog.ttl")

    if "--impact" in sys.argv:
        print(json.dumps(impact(g, sys.argv[sys.argv.index("--impact") + 1]), indent=1))
        return

    tables = {d["id"]: [f["name"] for f in d["fields"]] for d in reg["datasets"] if d["kind"] == "table"}
    report: dict = {"tables": [], "endpoints": [], "exports": [], "impact": []}

    repo_cols = schema_sql_columns()
    live_cols = live_d1_columns(list(tables)) if "--live" in sys.argv else None
    for t, documented in tables.items():
        actual = (live_cols or repo_cols).get(t, [])
        report["tables"].append({
            "table": t,
            "compared_with": "live D1" if live_cols else "schema.sql",
            "undocumented": [c for c in actual if c not in documented],
            "missing": [c for c in documented if c not in actual],
            "repo_vs_live": None if not live_cols else sorted(set(repo_cols.get(t, [])) ^ set(live_cols.get(t, []))),
        })

    for e in reg["endpoints"]:
        if e["path"].endswith(".csv"):
            continue
        q = "?limit=5" if e["path"] == "/v1/runs" else ""
        body = requests.get(API + e["path"] + q, headers=UA, timeout=30).json()
        if e["path"] == "/v1/vehicles":
            body = body["vehicles"][0] if body.get("vehicles") else {}
        elif e["path"] == "/v1/routes":
            body = body["routes"][0] if body.get("routes") else {}
        elif e["path"] == "/v1/runs":
            body = body["runs"][0] if body.get("runs") else {}
        elif e["path"] == "/v1/series":
            body = {"fleet": (body.get("fleet") or [{}])[-1], "delays": (body.get("delays") or [{}])[-1]}
        served = flatten_keys(body)
        documented = {f["name"] for f in e["fields"]}
        report["endpoints"].append({
            "endpoint": e["path"],
            "documented": len(documented & served),
            "served": len(served),
            "coverage_pct": round(100 * len(documented & served) / len(served), 1) if served else 0,
            "undocumented": sorted(served - documented),
            "documented_but_not_served": sorted(documented - served),
        })

    for name in ("fleet", "delays", "route_delays", "runs"):
        header = next(csv.reader(io.StringIO(requests.get(f"{API}/v1/export/{name}.csv?days=1", headers=UA, timeout=60).text)))
        documented = tables.get(name, [])
        report["exports"].append({"export": f"{name}.csv", "undocumented": [h for h in header if h not in documented], "missing": [c for c in documented if c not in header]})

    for t, cols in tables.items():
        for c in cols:
            report["impact"].append(impact(g, f"{t}.{c}"))

    (HERE / "drift.json").write_text(json.dumps(report, indent=1) + "\n")
    (ROOT / "lib" / "metadata-drift.json").write_text(json.dumps(report, indent=1) + "\n")
    for t in report["tables"]:
        print(f"table {t['table']:13} vs {t['compared_with']}: undocumented {t['undocumented'] or '-'} missing {t['missing'] or '-'}")
    for e in report["endpoints"]:
        print(f"api   {e['endpoint']:13} coverage {e['coverage_pct']}% ({e['documented']}/{e['served']}); undocumented {e['undocumented']}; stale {e['documented_but_not_served'] or '-'}")
    for x in report["exports"]:
        print(f"csv   {x['export']:17} undocumented {x['undocumented'] or '-'} missing {x['missing'] or '-'}")
    widest = max(report["impact"], key=lambda i: len(i["api_fields"]))
    print(f"widest impact: {widest['field']} -> {len(widest['api_fields'])} API fields, pages {widest['pages']}")


if __name__ == "__main__":
    main()
