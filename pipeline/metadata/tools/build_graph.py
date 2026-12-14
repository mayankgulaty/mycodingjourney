"""Build the metadata knowledge graph for the mcj-transit pipeline.

Reads fields.yaml (the field registry) and vocab.ttl (controlled vocabularies) and writes:
  catalog.ttl   an RDF graph: datasets and API services (DCAT), fields, lineage (PROV),
                quality checks (DQV) and links into the SKOS vocabularies
  catalog.json  the same catalog for the website, with each field's upstream and downstream
                lineage worked out by SPARQL property-path queries over the graph

Usage: python tools/build_graph.py   (from pipeline/metadata)
"""

from __future__ import annotations

import json
from pathlib import Path

import yaml
from rdflib import BNode, Graph, Literal, Namespace, URIRef
from rdflib.namespace import DCAT, DCTERMS, PROV, RDF, RDFS, SKOS, XSD

HERE = Path(__file__).resolve().parent.parent
SITE_JSON = HERE.parent.parent / "lib" / "metadata-catalog.json"

MCJ = Namespace("https://www.mycodingjourney.com/meta/")
VOC = Namespace("https://www.mycodingjourney.com/meta/vocab/")
DQV = Namespace("http://www.w3.org/ns/dqv#")
SCHEMA = Namespace("https://schema.org/")

XSD_TYPES = {
    "string": XSD.string,
    "integer": XSD.integer,
    "decimal": XSD.decimal,
    "boolean": XSD.boolean,
    "timestamp_s": XSD.integer,
    "timestamp_ms": XSD.integer,
    "json": RDF.JSON,
}

# Which feed each GTFS-Realtime message comes from.
MESSAGE_SOURCE = {
    "Position": ["tfi_vehicle_positions"],
    "VehicleDescriptor": ["tfi_vehicle_positions"],
    "TripUpdate": ["tfi_trip_updates"],
    "StopTimeUpdate": ["tfi_trip_updates"],
}


def ds(i: str) -> URIRef:
    return MCJ[f"dataset/{i}"]


def fld(dataset: str, name: str) -> URIRef:
    return MCJ[f"field/{dataset}.{name}"]


def build() -> tuple[Graph, dict]:
    reg = yaml.safe_load((HERE / "fields.yaml").read_text())
    g = Graph()
    for p, ns in [("mcj", MCJ), ("voc", VOC), ("dcat", DCAT), ("dct", DCTERMS), ("prov", PROV), ("skos", SKOS), ("dqv", DQV), ("schema", SCHEMA)]:
        g.bind(p, ns)
    vocab = Graph().parse(HERE / "vocab.ttl")

    catalog = MCJ["catalog"]
    g.add((catalog, RDF.type, DCAT.Catalog))
    g.add((catalog, DCTERMS.title, Literal("mcj-transit metadata catalog", lang="en")))
    g.add((catalog, DCTERMS.creator, Literal(reg["owner"])))

    # Feeds.
    for s in reg["sources"]:
        u = ds(s["id"])
        g.add((u, RDF.type, DCAT.Dataset))
        g.add((u, RDF.type, MCJ.SourceFeed))
        g.add((u, DCTERMS.title, Literal(s["title"], lang="en")))
        g.add((u, DCTERMS.publisher, Literal(s["publisher"])))
        g.add((u, DCTERMS.conformsTo, URIRef(s["spec"])))
        g.add((u, MCJ.refresh, Literal(s["refresh"])))
        dist = MCJ[f"distribution/{s['id']}"]
        g.add((u, DCAT.distribution, dist))
        g.add((dist, RDF.type, DCAT.Distribution))
        g.add((dist, DCAT.accessURL, URIRef(s["url"])))
        g.add((dist, DCTERMS["format"], Literal(s["format"])))

    # Quality checks, as DQV metrics.
    for c in reg["checks"]:
        u = MCJ[f"check/{c['id']}"]
        g.add((u, RDF.type, DQV.Metric))
        g.add((u, SKOS.prefLabel, Literal(c["id"])))
        g.add((u, SKOS.definition, Literal(c["rule"], lang="en")))
        g.add((u, MCJ.job, Literal(c["job"])))

    feed_ids = {s["id"] for s in reg["sources"]}

    # Tables and snapshots.
    for d in reg["datasets"]:
        u = ds(d["id"])
        g.add((catalog, DCAT.dataset, u))
        g.add((u, RDF.type, DCAT.Dataset))
        g.add((u, RDF.type, MCJ.Table if d["kind"] == "table" else MCJ.Snapshot))
        g.add((u, DCTERMS.title, Literal(d["title"], lang="en")))
        g.add((u, DCTERMS.description, Literal(d["description"], lang="en")))
        g.add((u, MCJ.grain, Literal(d["grain"])))
        g.add((u, MCJ.retention, Literal(d["retention"])))
        for k in d.get("key", []):
            g.add((u, MCJ.key, fld(d["id"], k)))
        for up in d.get("derived_from", []):
            g.add((u, PROV.wasDerivedFrom, ds(up)))
        feeds = [f for f in d.get("derived_from", []) if f in feed_ids]

        for f in d["fields"]:
            fu = fld(d["id"], f["name"])
            g.add((fu, RDF.type, MCJ.Field))
            g.add((fu, DCTERMS.isPartOf, u))
            g.add((fu, RDFS.label, Literal(f["name"])))
            g.add((fu, SKOS.definition, Literal(f["definition"], lang="en")))
            g.add((fu, MCJ.datatype, XSD_TYPES[f["type"]]))
            g.add((fu, MCJ.logicalType, Literal(f["type"])))
            g.add((fu, MCJ.nullable, Literal(bool(f.get("nullable", True)))))
            for key in ("unit", "pattern", "derived", "note"):
                if f.get(key) is not None:
                    pred = {"derived": MCJ.derivation, "note": SKOS.note}.get(key, MCJ[key])
                    g.add((fu, pred, Literal(f[key])))
            for key in ("min", "max"):
                if f.get(key) is not None:
                    g.add((fu, MCJ[key], Literal(f[key])))
            if f.get("vocabulary"):
                g.add((fu, MCJ.vocabulary, VOC[f["vocabulary"]]))
            if f.get("vocabulary_concept"):
                scheme, concept = f["vocabulary_concept"].split("/")
                g.add((fu, MCJ.concept, VOC[f"{scheme}-{concept}"]))
            if f.get("scope"):
                g.add((fu, MCJ.scope, VOC[f"Scope-{f['scope']}"]))
            for c in f.get("checks", []):
                g.add((fu, MCJ.guardedBy, MCJ[f"check/{c}"]))
            if f.get("source"):
                # The raw feed field this one comes from, as its own node, so lineage reaches the source.
                sf = MCJ[f"sourcefield/{f['source']}"]
                g.add((sf, RDF.type, MCJ.SourceField))
                g.add((sf, RDFS.label, Literal(f["source"])))
                msg = f["source"].split(".")[0]
                for feed in MESSAGE_SOURCE.get(msg, feeds):
                    g.add((sf, DCTERMS.isPartOf, ds(feed)))
                g.add((fu, PROV.wasDerivedFrom, sf))

    # Consumers (pages on the site).
    for c in reg["consumers"]:
        u = MCJ[f"consumer/{c['id']}"]
        g.add((u, RDF.type, SCHEMA.WebPage))
        g.add((u, DCTERMS.title, Literal(c["title"], lang="en")))
        g.add((u, SCHEMA.url, URIRef(c["url"])))

    # The read API: each endpoint is a DCAT data service; its fields derive from table fields.
    for e in reg["endpoints"]:
        u = MCJ[f"service/{e['id']}"]
        g.add((catalog, DCAT.service, u))
        g.add((u, RDF.type, DCAT.DataService))
        g.add((u, DCTERMS.title, Literal(e["title"], lang="en")))
        g.add((u, DCAT.endpointURL, URIRef("https://mcj-transit.mayankgulaty.workers.dev" + e["path"])))
        served = set()
        for f in e["fields"]:
            fu = fld(e["id"], f["name"])
            g.add((fu, RDF.type, MCJ.Field))
            g.add((fu, DCTERMS.isPartOf, u))
            g.add((fu, RDFS.label, Literal(f["name"])))
            src_ds, src_name = f["from"].split(".", 1)
            g.add((fu, PROV.wasDerivedFrom, fld(src_ds, src_name)))
            if f.get("note"):
                g.add((fu, SKOS.note, Literal(f["note"])))
            served.add(src_ds)
        for s in served:
            g.add((u, DCAT.servesDataset, ds(s)))
        for c in e["consumers"]:
            g.add((MCJ[f"consumer/{c}"], MCJ.reads, u))

    return g + vocab, reg


# ---------------------------------------------------------------- lineage by SPARQL

UPSTREAM = """
SELECT DISTINCT ?up ?label WHERE {
  ?field prov:wasDerivedFrom+ ?up .
  ?up rdfs:label ?label .
}"""

DOWNSTREAM = """
SELECT DISTINCT ?node ?label ?service ?page ?pageTitle WHERE {
  ?node prov:wasDerivedFrom+ ?field ; rdfs:label ?label ; dct:isPartOf ?service .
  OPTIONAL { ?page mcj:reads ?service ; dct:title ?pageTitle . }
}"""


def lineage(g: Graph, field: URIRef) -> dict:
    ns = {"prov": PROV, "rdfs": RDFS, "dct": DCTERMS, "mcj": MCJ}
    up = sorted({str(r.label) for r in g.query(UPSTREAM, initNs=ns, initBindings={"field": field})})
    down_rows = list(g.query(DOWNSTREAM, initNs=ns, initBindings={"field": field}))
    endpoints = sorted({str(r.service).rsplit("/", 1)[-1] for r in down_rows})
    pages = sorted({str(r.pageTitle) for r in down_rows if r.pageTitle})
    return {"upstream": up, "endpoints": endpoints, "pages": pages}


def to_json(g: Graph, reg: dict) -> dict:
    endpoint_path = {e["id"]: e["path"] for e in reg["endpoints"]}
    datasets = []
    for d in reg["datasets"]:
        fields = []
        for f in d["fields"]:
            lin = lineage(g, fld(d["id"], f["name"]))
            fields.append({
                **{k: f.get(k) for k in ("name", "type", "unit", "nullable", "min", "max", "pattern", "definition", "derived", "source", "scope", "vocabulary", "vocabulary_concept", "note")},
                "checks": f.get("checks", []),
                "upstream": lin["upstream"],
                "endpoints": [endpoint_path.get(e, e) for e in lin["endpoints"]],
                "pages": lin["pages"],
            })
        datasets.append({k: d.get(k) for k in ("id", "kind", "title", "description", "grain", "key", "retention", "derived_from")} | {"fields": fields})

    vocab = Graph().parse(HERE / "vocab.ttl")
    schemes = []
    for s in sorted(vocab.subjects(RDF.type, SKOS.ConceptScheme)):
        concepts = []
        for c in sorted(vocab.subjects(SKOS.inScheme, s), key=lambda c: str(vocab.value(c, SKOS.notation))):
            concepts.append({
                "notation": str(vocab.value(c, SKOS.notation)),
                "label": str(vocab.value(c, SKOS.prefLabel)),
                "definition": str(vocab.value(c, SKOS.definition) or ""),
                "broader": str(vocab.value(c, SKOS.broader)).rsplit("-", 1)[-1] if vocab.value(c, SKOS.broader) else None,
                "deprecated": bool(vocab.value(c, URIRef("http://www.w3.org/2002/07/owl#deprecated"))),
                "note": str(vocab.value(c, SKOS.scopeNote) or vocab.value(c, SKOS.changeNote) or vocab.value(c, SKOS.editorialNote) or "") or None,
            })
        schemes.append({"id": str(s).rsplit("/", 1)[-1], "label": str(vocab.value(s, SKOS.prefLabel)), "definition": str(vocab.value(s, SKOS.definition)), "concepts": concepts})

    return {
        "generated_from": "pipeline/metadata/fields.yaml + vocab.ttl",
        "triples": len(g),
        "sources": reg["sources"],
        "datasets": datasets,
        "endpoints": [{"id": e["id"], "path": e["path"], "title": e["title"], "consumers": e["consumers"], "fields": e["fields"]} for e in reg["endpoints"]],
        "consumers": reg["consumers"],
        "checks": reg["checks"],
        "vocabularies": schemes,
    }


def main() -> None:
    g, reg = build()
    g.serialize(HERE / "catalog.ttl", format="turtle")
    out = to_json(g, reg)
    SITE_JSON.write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")
    n_fields = sum(len(d["fields"]) for d in reg["datasets"])
    print(f"catalog.ttl: {len(g)} triples · {len(reg['datasets'])} datasets · {n_fields} fields · {len(reg['endpoints'])} endpoints")
    print(f"site json:   {SITE_JSON.relative_to(HERE.parent.parent)}")


if __name__ == "__main__":
    main()
