-- mcj-transit: D1 schema for the live Dublin bus pipeline.
-- Apply: npx wrangler d1 execute mcj-transit --remote --file pipeline/schema.sql

-- One row per pipeline run (every minute).
CREATE TABLE IF NOT EXISTS runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job TEXT NOT NULL,              -- 'vehicles' | 'trip_updates' | 'maintenance'
  started_at INTEGER NOT NULL,    -- unix ms
  duration_ms INTEGER NOT NULL,
  status TEXT NOT NULL,           -- 'ok' | 'warn' | 'fail' | 'throttled'
  rows_in INTEGER,
  rows_out INTEGER,
  feed_ts INTEGER,                -- unix s, from the feed header
  lag_s INTEGER,                  -- how old the feed was when we read it
  bytes INTEGER,
  checks TEXT,                    -- JSON: [{name, ok, detail}]
  error TEXT
);
CREATE INDEX IF NOT EXISTS runs_started ON runs (started_at);

-- Fleet size over time (from the vehicles job).
CREATE TABLE IF NOT EXISTS fleet (
  ts INTEGER PRIMARY KEY,         -- unix s (feed timestamp)
  vehicles INTEGER NOT NULL,      -- vehicles reporting inside Dublin
  routes INTEGER NOT NULL,        -- distinct routes among them
  national INTEGER NOT NULL       -- vehicles reporting nationwide
);

-- Network delay over time (from the trip_updates job), Dublin buses on the road only.
CREATE TABLE IF NOT EXISTS delays (
  ts INTEGER PRIMARY KEY,
  trips INTEGER NOT NULL,
  median_s INTEGER,
  p90_s INTEGER,
  on_time_pct REAL,               -- between 1 min early and 5 min late
  late5_pct REAL,                 -- more than 5 min late
  early_pct REAL,                 -- more than 1 min early
  cancelled INTEGER NOT NULL      -- cancelled trips, nationwide
);

-- Per-route delay every 15 minutes.
CREATE TABLE IF NOT EXISTS route_delays (
  ts INTEGER NOT NULL,
  route TEXT NOT NULL,
  trips INTEGER NOT NULL,
  median_s INTEGER,
  p90_s INTEGER,
  on_time_pct REAL,
  PRIMARY KEY (ts, route)
);

-- Latest snapshots served to the site (vehicle positions, route table).
CREATE TABLE IF NOT EXISTS snapshots (
  key TEXT PRIMARY KEY,
  ts INTEGER NOT NULL,
  body TEXT NOT NULL
);
