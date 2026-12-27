-- Safe to run more than once.
CREATE TABLE IF NOT EXISTS stores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS shops (
  id TEXT PRIMARY KEY,
  store_id INTEGER NOT NULL REFERENCES stores(id),
  visit_date TEXT NOT NULL,
  week_label TEXT NOT NULL,
  week_custom INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  vimeo_id TEXT NOT NULL DEFAULT '',
  vimeo_hash TEXT NOT NULL DEFAULT '',
  -- This shop's own copy of the questions, with answers and comments.
  scorecard TEXT NOT NULL,
  score INTEGER,
  win TEXT NOT NULL DEFAULT '',
  fix TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS shops_by_date ON shops (status, visit_date);
CREATE INDEX IF NOT EXISTS shops_by_store ON shops (store_id, visit_date);

CREATE TABLE IF NOT EXISTS photos (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES shops(id),
  kind TEXT NOT NULL CHECK (kind IN ('food', 'bathroom')),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS photos_by_shop ON photos (shop_id);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS login_attempts (
  who TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  started_at INTEGER NOT NULL
);
