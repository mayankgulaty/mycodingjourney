# Metadata catalog for the transit pipeline

A field registry, controlled vocabularies and validation rules for the live Dublin bus pipeline in `../src`, compiled into an RDF knowledge graph. The tools read the live system from outside; the pipeline does not depend on them (except `expected_volume.json`, which it imports for its hourly row-count bounds).

Write-up: https://www.mycodingjourney.com/projects/case-studies/transit-metadata

## Files

| File | What it is |
|---|---|
| `fields.yaml` | Source of truth: every dataset, field, endpoint, consumer and check, with definitions, types, ranges, scope, source (GTFS-Realtime path) and notes |
| `vocab.ttl` | SKOS concept schemes: run status, job type, delay class, measurement scope, GTFS-RT schedule relationship (deprecated and experimental values marked) |
| `shapes.ttl` | SHACL shapes, including `mcj:InVocabulary`, a SPARQL-based constraint that checks codes against the SKOS schemes |
| `catalog.ttl` | Generated graph: DCAT datasets and services, PROV lineage, DQV checks |
| `report.md` / `report.json` | Latest profiling and validation findings |
| `drift.json` | Registry vs database schema, API keys and CSV headers |
| `expected_volume.json` | Lower bound on rows per Dublin hour, learned from history |

## Tools

```sh
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt

.venv/bin/python tools/build_graph.py        # fields.yaml + vocab.ttl -> catalog.ttl and the site's JSON
.venv/bin/python tools/profile.py            # profile the live API, run SHACL, write report.*
.venv/bin/python tools/profile.py --source   # also read the raw TFI feeds (needs TFI_API_KEY)
.venv/bin/python tools/drift.py              # documentation drift against schema.sql and the API
.venv/bin/python tools/drift.py --live       # ... against the live D1 database (needs wrangler)
.venv/bin/python tools/drift.py --impact delays.on_time_pct   # what depends on this field?
.venv/bin/python tools/expected_volume.py    # re-learn the hourly row-count bounds
```
