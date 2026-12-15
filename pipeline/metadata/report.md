# Data-quality report: mcj-transit

Generated 2026-12-14T13:59:13+00:00 by `tools/profile.py`.

## Findings

### Feed age is sometimes negative (validity, low)

- **Field:** `runs.lag_s`
- **Evidence:** 80 of 4311 runs in 3 days (1.86%), as low as -12 s
- **Why it matters:** lag_s is our clock minus the feed's timestamp. A negative value means the feed's clock runs slightly ahead of Cloudflare's. Freshness is still fine, but a rule that assumes age is never negative would misfire.
- **Action:** Clamp at 0 for display, keep the raw value, and record the clock difference as its own metric.

### 0% on time when no buses were measured (validity, medium)

- **Field:** `delays.on_time_pct`
- **Evidence:** 3 of 7852 delay snapshots in 14 days had 0 matched buses; 3 of them store on_time_pct = 0 instead of empty
- **Why it matters:** With no buses measured, the honest answer is 'unknown', not 0%. A chart or an average over these rows reads them as the worst possible punctuality.
- **Action:** Store NULL when trips = 0, and make the registry say the field is empty when nothing was measured.

### One table, two scopes (consistency, medium)

- **Field:** `delays.cancelled`
- **Evidence:** cancelled counts trips nationwide (median 21 per snapshot) while trips, median_s and on_time_pct describe Dublin buses on the road (median 542); a naive cancelled / trips would claim 3.9% of Dublin buses are cancelled
- **Why it matters:** Nothing in the column name says so. Anyone computing a cancellation rate as cancelled / trips would get a number that means nothing.
- **Action:** Recorded as scope = national in the registry and the vocabulary; next, rename it cancelled_national or move it to its own table.

### How complete the fleet history is (completeness, low)

- **Field:** `fleet.ts`
- **Evidence:** 7860 snapshots over 10.9 days against about 7878 expected every 2 minutes (99.77%); 2 gaps longer than 5 minutes, the longest 8 min
- **Why it matters:** Each gap is a run that was throttled, failed, or saw a feed that hadn't moved. Averages over a period should say how much of it they cover.
- **Action:** Report coverage next to any period average; alert when a gap passes 10 minutes.

### Some buses on the map have no delay (completeness, low)

- **Field:** `/v1/vehicles.delay_s`
- **Evidence:** 58 of 758 buses (7.65%) have no delay right now; positions and delays are 62 s apart
- **Why it matters:** Positions and delays come from two feeds read on alternate minutes and joined on trip id. A bus that started its trip after the last delay read has no delay yet.
- **Action:** Shown as 'no delay data', never as on time; the registry notes the two-minute skew on the field.

### Route names after normalisation (validity, ok)

- **Field:** `route_delays.route`
- **Evidence:** 188 distinct routes in 3 days; 0 outside the expected shape
- **Why it matters:** Upstream route ids come as agency_route_variant, but route 13 arrived with spaces ('1 13 c a#1'). The parser normalises both shapes and counts odd ones on every run.
- **Action:** Keep the route_id_format check; widen the pattern only with a reason recorded in the registry.

### Night-time false alarms (accuracy, high)

- **Field:** `runs.status`
- **Evidence:** 1026 of 4323 runs in 3 days ended 'warn'; 1002 of them (97.66%) only because the row count was under a fixed minimum (200 vehicles, 500 trip updates), all between midnight and 7 a.m. Night service drops to 19 vehicles nationwide
- **Why it matters:** A check that fires every night trains people to ignore it, and a real outage at 3 a.m. would look exactly like normal. The threshold described the daytime, not the data.
- **Action:** Expected volume is now metadata: a lower bound for each Dublin hour, learned from history (expected_volume.json), instead of one constant.

### Run outcomes (timeliness, low)

- **Field:** `runs.status`
- **Evidence:** 3 days: ok 3288, warn 1026, fail 9; failed checks in the last 200 runs: none
- **Why it matters:** 'throttled' is a planned outcome of the source's rate limit, not a failure, so it has its own value in the RunStatus vocabulary. The health snapshot's success_pct_24h still counts throttled runs against success, which the registry now says.
- **Action:** Failed runs were all upstream: HTTP 520/525 from the feed's edge and dropped connections. Next: report success with throttled runs excluded, and throttling on its own.

## SHACL validation

1078 records, 5715 triples: 4 violations.

- `run.lag_s`: 4 (e.g. run/15599, value -1: Feed age is negative: the feed's timestamp is ahead of the pipeline's clock)

## Raw feed profile

```json
{
 "read_at": "2026-12-14T13:58:02+00:00",
 "trip_updates": {
  "entities": 3247,
  "schedule_relationship": {
   "SCHEDULED": 3125,
   "ADDED": 79,
   "CANCELED": 43
  },
  "without_trip_id": {
   "ADDED": 79
  },
  "header_version": "2.0"
 },
 "vehicles": {
  "entities": 1211,
  "route_id_shapes": {
   "9_9_a_a": 507,
   "9_a9_a": 236,
   "9_9a_a_a": 135,
   "9_9_a": 128,
   "(no route_id)": 66,
   "9_a9": 53,
   "9_a9_a_a": 34,
   "9_9a_a": 19
  },
  "unusual_route_ids": {}
 }
}
```

## Field profiles

### runs (4323 rows)

| field | empty % | distinct | min | max | checks |
|---|---|---|---|---|---|
| id | 0.0 | 4323 | 11432 | 15754 |  |
| job | 0.0 | 3 |  |  | vocab 100.0% |
| started_at | 0.0 | 4320 | 1796997349000 | 1797256489000 |  |
| duration_ms | 0.0 | 2051 | 17 | 121651 | range 100.0% |
| status | 0.0 | 3 |  |  | vocab 100.0% |
| rows_in | 0.21 | 2113 | 0 | 4052 | range 100.0% |
| rows_out | 0.21 | 927 | 0 | 1100 | range 100.0% |
| feed_ts | 0.28 | 4311 | 1796997342 | 1797256489 |  |
| lag_s | 0.28 | 22 | -12 | 48 | range 98.14% |
| bytes | 0.28 | 4169 | 1341 | 1472602 | range 100.0% |
| error | 99.79 | 3 |  |  |  |

### fleet (7860 rows)

| field | empty % | distinct | min | max | checks |
|---|---|---|---|---|---|
| ts | 0.0 | 7860 | 1796311363 | 1797256606 |  |
| vehicles | 0.0 | 1085 | 0 | 1123 | range 100.0% |
| routes | 0.0 | 172 | 0 | 174 | range 100.0% |
| national | 0.0 | 1529 | 19 | 1634 | range 100.0% |

### delays (7852 rows)

| field | empty % | distinct | min | max | checks |
|---|---|---|---|---|---|
| ts | 0.0 | 7852 | 1796311305 | 1797256667 |  |
| trips | 0.0 | 1053 | 0 | 1077 | range 100.0% |
| median_s | 0.04 | 359 | 0 | 492 | range 100.0% |
| p90_s | 0.04 | 1042 | 74 | 3551 | range 100.0% |
| on_time_pct | 0.0 | 557 | 0 | 100 | range 100.0% |
| late5_pct | 0.0 | 542 | 0 | 59.1 | range 100.0% |
| early_pct | 0.0 | 226 | 0 | 27.5 | range 100.0% |
| cancelled | 0.0 | 99 | 0 | 98 | range 100.0% |

### route_delays (24988 rows)

| field | empty % | distinct | min | max | checks |
|---|---|---|---|---|---|
| ts | 0.0 | 287 | 1796997600 | 1797255900 |  |
| route | 0.0 | 188 |  |  | pattern 100.0% |
| trips | 0.0 | 38 | 1 | 39 | range 100.0% |
| median_s | 0.0 | 1494 | -6549 | 6860 | range 100.0% |
| p90_s | 0.0 | 2066 | -6549 | 7192 | range 100.0% |
| on_time_pct | 0.0 | 196 | 0 | 100 | range 100.0% |

### snapshot_vehicles (758 rows)

| field | empty % | distinct | min | max | checks |
|---|---|---|---|---|---|
| route | 0.0 | 121 |  |  | pattern 100.0% |
| lat | 0.0 | 729 | 53.20139 | 53.61334 | range 100.0% |
| lon | 0.0 | 741 | -6.59367 | -6.06402 | range 100.0% |
| bearing | 91.69 | 8 | 0 | 315 | range 100.0% |

### snapshot_routes (120 rows)

| field | empty % | distinct | min | max | checks |
|---|---|---|---|---|---|
| route | 0.0 | 120 |  |  | pattern 100.0% |
| trips | 0.0 | 19 | 1 | 28 | range 100.0% |
| median_s | 0.0 | 76 | -54 | 1199 | range 100.0% |
| p90_s | 0.0 | 106 | -5 | 1641 | range 100.0% |
| on_time_pct | 0.0 | 28 | 0 | 100 | range 100.0% |

