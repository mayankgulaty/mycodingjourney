/**
 * On-Call: four data incidents, each modelled on a bug that really happens in data pipelines
 * (and, in the case of #3, a weakness of my own live pipeline's parser).
 * Evidence is static so the game works offline and never depends on live data.
 */

export interface Evidence {
  title: string
  sql: string
  columns: string[]
  rows: (string | number | null)[][]
  note?: string
}

export interface Choice {
  text: string
  correct?: boolean
  why: string
}

export interface Incident {
  id: string
  title: string
  sev: 'SEV-2' | 'SEV-3'
  when: string
  page: string
  chart: { title: string; unit: string; labels: string[]; values: number[]; markFrom: number }
  logs: string[]
  evidence: Evidence[]
  hint: string
  causes: Choice[]
  fixes: Choice[]
  debrief: string[]
}

export const INCIDENTS: Incident[] = [
  {
    id: 'dst',
    title: 'Every bus is exactly an hour late',
    sev: 'SEV-2',
    when: 'Sunday 25 October, 03:12',
    page: 'dash.network_delay: median delay is +61.4 min (alert above +15 min). Started around 01:00 UTC. The ops channel wants to know why every bus in Dublin is suddenly an hour late.',
    chart: {
      title: 'Median network delay (min), hourly',
      unit: ' min',
      labels: ['Sat 20:00', '21:00', '22:00', '23:00', 'Sun 00:00', '01:00', '02:00', '03:00'],
      values: [1.9, 1.6, 1.4, 1.1, 0.9, 61.1, 61.4, 61.2],
      markFrom: 5,
    },
    logs: [
      '2026-10-25T00:58:01Z INFO  transform.delays  rows=3,412  schedule_tz=+01:00',
      '2026-10-25T01:00:02Z INFO  transform.delays  rows=3,398  schedule_tz=+01:00',
      '2026-10-25T01:00:02Z WARN  dq.delay_range    97.8% of delays above +45 min (limit 5%)  [warn: not paged]',
      '2026-10-25T01:02:03Z INFO  transform.delays  rows=3,377  schedule_tz=+01:00',
      '# config/pipeline.yaml',
      'schedule_tz_offset: "+01:00"   # Irish Standard Time (summer)',
    ],
    evidence: [
      {
        title: 'Our computed delay, before and after 01:00',
        sql: "SELECT period, round(median(delay_s)/60.0, 1) AS median_min\nFROM fct_delays WHERE ts BETWEEN '2026-10-25 00:00' AND '02:00'\nGROUP BY period;",
        columns: ['period', 'median_min'],
        rows: [['00:00–00:59', 0.9], ['01:00–01:59', 61.1]],
      },
      {
        title: 'The delay field the feed itself reports',
        sql: "SELECT period, round(median(feed_delay_s)/60.0, 1) AS median_min\nFROM raw_trip_updates WHERE ts BETWEEN '2026-10-25 00:00' AND '02:00'\nGROUP BY period;",
        columns: ['period', 'median_min'],
        rows: [['00:00–00:59', 0.9], ['01:00–01:59', 1.0]],
        note: 'The raw feed looks normal on both sides of 01:00.',
      },
      {
        title: 'One trip, step by step',
        sql: "SELECT trip_id, scheduled_local, scheduled_utc_computed, actual_utc,\n       (actual_utc - scheduled_utc_computed) AS delay\nFROM fct_delays WHERE trip_id = '6067_97198' AND stop_sequence = 26;",
        columns: ['trip_id', 'scheduled_local', 'scheduled_utc_computed', 'actual_utc', 'delay'],
        rows: [['6067_97198', '08:30', '07:30', '08:31', '+61 min']],
        note: 'The bus was a minute late. After 01:00 UTC on Sunday, Irish time equals UTC, so 08:30 local is 08:30 UTC. Subtracting a fixed hour puts the schedule an hour early, so every bus looks an hour late.',
      },
    ],
    hint: 'Quack. Why exactly 60 minutes, and why at 01:00 UTC on the last Sunday in October?',
    causes: [
      { text: 'The feed changed its delay units from seconds to minutes.', why: 'The raw feed’s own delay field is normal after 01:00. Something in our transform changed, not the source.' },
      { text: 'Scheduled times are converted to UTC with a fixed +01:00 offset, and Irish clocks went back at 01:00 UTC.', correct: true, why: 'Exactly 60 minutes, starting at exactly the moment summer time ended. A fixed offset can’t know about daylight saving.' },
      { text: 'A road closure is holding up buses across the city.', why: 'A closure delays some routes by different amounts. Every bus at exactly +60 minutes isn’t traffic, and the raw feed says they’re on time.' },
      { text: 'A retry loaded the same trip updates twice.', why: 'Duplicates change counts and averages a little. They don’t shift every delay by exactly 60 minutes.' },
    ],
    fixes: [
      { text: 'Change the constant to "+00:00".', why: 'That fixes tonight and breaks again on the last Sunday in March. The bug is the constant, not its value.' },
      { text: 'Convert with the time zone (Europe/Dublin) instead of an offset, backfill from 01:00, and add tests for both clock changes.', correct: true, why: 'Zone-aware conversion handles both transitions. Backfilling repairs the bad hours, and the tests stop it coming back.' },
      { text: 'Cap delays at 30 minutes in the dashboard.', why: 'That hides the symptom and also hides buses that really are badly late. The table underneath is still wrong.' },
    ],
    debrief: [
      'Timezones are the classic data bug because they work perfectly for months, then fail all at once at 01:00 on a Sunday.',
      'The data-quality check did fire, at warn level, which didn’t page anyone. A check that fires on a 60-minute shift should be an error.',
      'In my live pipeline every timestamp stays in UTC (the feed’s own epoch seconds) until the moment it is displayed.',
    ],
  },
  {
    id: 'fanout',
    title: 'Route 39A doubled overnight',
    sev: 'SEV-3',
    when: 'Monday 2 November, 07:40',
    page: 'report.daily_trips: route 39A ran 1,284 trips yesterday, up 100% day on day (642 the day before). This report feeds the operator’s monthly contract numbers.',
    chart: {
      title: 'Trips per day, route 39A',
      unit: '',
      labels: ['26 Oct', '27 Oct', '28 Oct', '29 Oct', '30 Oct', '31 Oct', '1 Nov', '2 Nov'],
      values: [640, 646, 638, 644, 641, 598, 602, 1284],
      markFrom: 7,
    },
    logs: [
      '2026-11-02T00:05:11Z INFO  dim_routes  SCD2 merge: 1 changed row (route_id=39A, operator_contract C-2026-11 valid from 2026-11-02)',
      '2026-11-02T00:20:40Z INFO  fct_trips   join stg_trips ⋈ dim_routes ON route_id',
      '2026-11-02T00:20:44Z INFO  fct_trips   rows in=41,206 rows out=41,848',
      '2026-11-02T00:21:02Z INFO  report.daily_trips built',
    ],
    evidence: [
      {
        title: 'Trips for 39A before the join',
        sql: "SELECT count(*) FROM stg_trips\nWHERE route_id = '39A' AND service_date = '2026-11-02';",
        columns: ['count'],
        rows: [[642]],
      },
      {
        title: 'Trips for 39A after the join',
        sql: "SELECT count(*) FROM fct_trips\nWHERE route_id = '39A' AND service_date = '2026-11-02';",
        columns: ['count'],
        rows: [[1284]],
      },
      {
        title: 'What dim_routes holds for 39A',
        sql: "SELECT route_id, operator_contract, valid_from, valid_to, is_current\nFROM dim_routes WHERE route_id = '39A';",
        columns: ['route_id', 'operator_contract', 'valid_from', 'valid_to', 'is_current'],
        rows: [['39A', 'C-2024-03', '2024-03-01', '2026-11-01', 'false'], ['39A', 'C-2026-11', '2026-11-02', null, 'true']],
        note: 'A slowly changing dimension (type 2) keeps one row per version, so route_id alone is no longer unique.',
      },
    ],
    hint: 'Quack. Count the rows before and after the join. Is the right-hand side still unique on the join key?',
    causes: [
      { text: 'A new contract really did double the 39A timetable.', why: 'Staging has 642 trips, the same as every other day. The extra rows appear in the join.' },
      { text: 'dim_routes now has two versions of 39A, and joining on route_id alone matches every trip twice.', correct: true, why: 'Rows in 642, rows out 1,284. Exactly one route changed version, so exactly one route doubled.' },
      { text: 'The feed sent every 39A trip twice.', why: 'The staging count is normal, so the duplication happens after ingestion.' },
      { text: 'A timezone shift moved yesterday’s trips into today.', why: 'That would move trips between days, not exactly double one route.' },
    ],
    fixes: [
      { text: 'Add SELECT DISTINCT after the join.', why: 'It hides this case, costs a sort, and silently merges rows that are legitimately identical.' },
      { text: 'Delete the old 39A row from dim_routes.', why: 'That destroys the contract history the dimension exists to keep, and October’s numbers would change.' },
      { text: 'Join on route_id and service_date between valid_from and valid_to, and add a test that the join keeps the row count.', correct: true, why: 'This is a point-in-time join, the correct way to use a type-2 dimension, and the row-count test catches the next fan-out before a report does.' },
    ],
    debrief: [
      'Fan-out joins are the quietest bug in analytics: nothing errors, numbers just get bigger.',
      'The cheapest guard is a test that asserts the grain: rows out = rows in for a many-to-one join, and uniqueness of the dimension key for the date you join on.',
      'dbt-style unique and relationships tests, or a single assert in the pipeline, catch this in CI.',
    ],
  },
  {
    id: 'drift',
    title: 'A third of the buses lost their route',
    sev: 'SEV-2',
    when: 'Tuesday 10 November, 14:20',
    page: 'dq.null_route: 38% of vehicle rows have route = NULL (limit 1%) since 14:02. The live map shows hundreds of unlabelled buses.',
    chart: {
      title: 'Share of vehicles with no route (%), every 10 min',
      unit: '%',
      labels: ['13:20', '13:30', '13:40', '13:50', '14:00', '14:10', '14:20'],
      values: [0.2, 0.1, 0.3, 0.2, 37.6, 38.1, 37.9],
      markFrom: 4,
    },
    logs: [
      '2026-11-10T14:00:01Z INFO  extract.vehicles  1,318 entities, 107 KB',
      '2026-11-10T14:02:01Z INFO  extract.vehicles  1,322 entities, 104 KB',
      '2026-11-10T14:02:01Z WARN  dq.null_route     502 rows with route = NULL (38.0%)',
      '# last deploy of our pipeline: Monday 9 November, 10:14 (no changes since)',
      '# parser: route = route_id.split("_")[1]   // "3_L3_a" -> "L3"',
    ],
    evidence: [
      {
        title: 'Null routes by operator prefix',
        sql: "SELECT operator, count(*) AS vehicles,\n       round(100.0 * count(*) FILTER (WHERE route IS NULL) / count(*), 1) AS null_pct\nFROM vehicles WHERE ts > '14:02' GROUP BY operator;",
        columns: ['operator', 'vehicles', 'null_pct'],
        rows: [['1', 612, 0.0], ['2', 208, 0.0], ['3', 502, 100.0]],
      },
      {
        title: 'Raw route_id for operator 3, before and after',
        sql: "SELECT period, any_value(raw_route_id) AS example\nFROM raw_vehicles WHERE operator = '3' GROUP BY period;",
        columns: ['period', 'example'],
        rows: [['before 14:02', '3_L3_a'], ['after 14:02', 'L3']],
        note: 'The id no longer contains an underscore, so split("_")[1] returns nothing.',
      },
      {
        title: 'Are those buses still moving?',
        sql: "SELECT count(*) AS reporting, round(avg(speed_kmh), 1) AS avg_speed\nFROM vehicles WHERE operator = '3' AND ts > '14:02';",
        columns: ['reporting', 'avg_speed'],
        rows: [[502, 17.4]],
      },
    ],
    hint: 'Quack. Is it every operator, or one? Look at what the raw id looks like now.',
    causes: [
      { text: 'Operator 3’s buses stopped running at 14:00.', why: '502 of them are reporting positions and moving at 17 km/h. Only the route label is missing.' },
      { text: 'Our last deploy broke the parser.', why: 'Nothing was deployed since Monday morning, and the break is at 14:02 on Tuesday, for one operator only.' },
      { text: 'The upstream feed changed one operator’s route_id format, and our parser assumes "agency_route_variant".', correct: true, why: 'One operator, a clean step at 14:02, and the raw id changed shape. The parser’s string-splitting assumption broke.' },
      { text: 'Packet loss is dropping fields from the feed.', why: 'Loss would be random across operators and fields. This is 100% of one operator and 0% of the others.' },
    ],
    fixes: [
      { text: 'Drop rows where route is NULL so the map looks clean.', why: 'You’d silently lose 38% of the fleet, and every average would quietly shift.' },
      { text: 'Map route_id through the static GTFS routes table instead of splitting strings, fail loudly on unknown ids, and backfill from 14:02.', correct: true, why: 'The official lookup survives format changes, a hard failure surfaces the next drift in minutes, and the backfill repairs the gap.' },
      { text: 'Email the provider to change it back and wait.', why: 'Worth telling them, but the format may be intentional, and your data is broken until they reply.' },
    ],
    debrief: [
      'This one is personal. On its first day, my live pipeline met route 13’s id as "1 13 c a#1", with spaces instead of underscores, and its route name came out wrong. The parser now handles both, and a route_id_format check counts odd ids on every run.',
      'Schema and format drift is the most common upstream failure. Contracts (expected shapes, enforced at ingestion) turn silent nulls into loud errors.',
      'Next on my list for the live pipeline: join the static GTFS timetable for route names, as the case study says.',
    ],
  },
  {
    id: 'retry',
    title: 'Friday, 5 p.m., counted twice',
    sev: 'SEV-3',
    when: 'Monday 9 November, 09:05',
    page: 'kpi.weekly: Friday 17:00–18:00 shows 6,820 trip updates, about double every other hour. The weekly report goes to management at 10:00.',
    chart: {
      title: 'Trip updates loaded per hour, Friday',
      unit: '',
      labels: ['13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00'],
      values: [3390, 3402, 3398, 3415, 6820, 3405, 3388],
      markFrom: 4,
    },
    logs: [
      '2026-11-06T18:00:04Z INFO  load_hour[17:00] attempt=1  INSERT 3,410 rows into fct_trip_updates',
      '2026-11-06T18:00:09Z INFO  load_hour[17:00] attempt=1  COMMIT ok',
      '2026-11-06T18:14:09Z ERROR load_hour[17:00] attempt=1  timeout waiting for downstream ack, task marked FAILED',
      '2026-11-06T18:15:10Z INFO  load_hour[17:00] attempt=2  INSERT 3,410 rows into fct_trip_updates',
      '2026-11-06T18:15:15Z INFO  load_hour[17:00] attempt=2  COMMIT ok, task SUCCESS',
    ],
    evidence: [
      {
        title: 'Rows vs distinct natural keys for 17:00',
        sql: "SELECT count(*) AS rows,\n       count(DISTINCT (trip_id, feed_ts)) AS distinct_keys\nFROM fct_trip_updates WHERE hour = '2026-11-06 17:00';",
        columns: ['rows', 'distinct_keys'],
        rows: [[6820, 3410]],
      },
      {
        title: 'Rows by load attempt',
        sql: "SELECT load_attempt, count(*)\nFROM fct_trip_updates WHERE hour = '2026-11-06 17:00'\nGROUP BY load_attempt;",
        columns: ['load_attempt', 'count'],
        rows: [[1, 3410], [2, 3410]],
      },
      {
        title: 'Same hour last Friday',
        sql: "SELECT count(*) FROM fct_trip_updates WHERE hour = '2026-10-30 17:00';",
        columns: ['count'],
        rows: [[3406]],
      },
    ],
    hint: 'Quack. The first attempt committed, then failed. What did the second attempt do?',
    causes: [
      { text: 'Friday rush hour really has twice the trips.', why: 'Last Friday’s 17:00 had 3,406. And every row exists exactly twice.' },
      { text: 'The load committed, then the task timed out and was retried, and the plain INSERT appended the same hour again.', correct: true, why: 'Attempt 1 and attempt 2 each loaded 3,410 rows, and distinct keys are exactly half the rows.' },
      { text: 'The feed sent duplicate trip updates at 17:00.', why: 'The duplicates split exactly by load_attempt, so they were created by our load, not by the source.' },
      { text: 'Daylight saving moved an extra hour in.', why: 'No clock change on 6 November, and the extra rows are exact copies, not a different hour.' },
    ],
    fixes: [
      { text: 'Turn off retries for this task.', why: 'Then the next real failure leaves a hole instead of duplicates. Retries are good; non-idempotent writes are the problem.' },
      { text: 'Make the load idempotent: replace the hour’s partition in one transaction (or MERGE on trip_id + feed_ts), then rebuild 17:00.', correct: true, why: 'Running it once or five times gives the same result, which is exactly what a retrying scheduler needs.' },
      { text: 'Add DISTINCT to the weekly KPI query.', why: 'The report looks right, every other consumer of the table is still wrong, and so is the next report.' },
    ],
    debrief: [
      'Every scheduler retries, so every load must be safe to run twice. That property, idempotency, matters more than speed.',
      'My live pipeline keys its time series on the feed’s own timestamp and writes with INSERT OR IGNORE, so a retried or repeated run can’t double-count.',
      'The timeout after commit is the nasty part: the work succeeded, but the orchestrator believed it failed.',
    ],
  },
]
