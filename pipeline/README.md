# mcj-transit: a live Dublin bus pipeline

A small production pipeline on one Cloudflare Worker. Every minute it pulls Transport for Ireland's GTFS-Realtime feeds, validates them, loads aggregates into D1 and records how the run went. It powers the live numbers on [mycodingjourney.com](https://www.mycodingjourney.com) and the ops console in the playground.

Write-up: [A production pipeline, running on this site](https://www.mycodingjourney.com/projects/case-studies/live-transit-pipeline)

## How it works

- **Schedule:** a cron trigger every minute. The API key allows about one request a minute, so vehicle positions run on even minutes and trip updates on odd minutes.
- **Extract:** `src/gtfsrt.ts` is a hand-written protobuf decoder that reads only the fields the pipeline needs (about 3,500 trip updates in 3–5 ms).
- **Validate:** each run checks freshness, row counts, coordinates, route ID format, duplicate IDs, delay outliers and the trip-to-vehicle join. A run is `ok`, `warn`, `fail` or `throttled`.
- **Load:** D1 tables for runs, fleet and delay time series, per-route delays and the latest snapshots (`schema.sql`). Writes are idempotent (`INSERT OR IGNORE` on the feed timestamp).
- **Serve:** a read-only API from the same Worker: `/v1/live`, `/v1/vehicles`, `/v1/routes`, `/v1/runs`, `/v1/series`, and CSV exports under `/v1/export/`.
- **Maintain:** a nightly job trims old rows to stay inside D1's free-tier limits.

## Run it yourself

```sh
cd pipeline
npm i -g wrangler            # or use npx
wrangler d1 create mcj-transit   # put the id in wrangler.jsonc
wrangler d1 execute mcj-transit --remote --file schema.sql
wrangler secret put TFI_API_KEY  # a free key from developer.nationaltransport.ie
wrangler types && wrangler deploy
```
