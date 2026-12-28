-- Every form request is saved here first, then sent to the Google Sheet.
CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  submission_key TEXT NOT NULL UNIQUE,
  form TEXT NOT NULL,
  year TEXT NOT NULL,
  data TEXT NOT NULL,
  notify TEXT NOT NULL,
  subject TEXT NOT NULL,
  sent INTEGER NOT NULL DEFAULT 0,
  tries INTEGER NOT NULL DEFAULT 0,
  last_error TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS leads_unsent ON leads (sent, tries);
CREATE TABLE IF NOT EXISTS lead_rate (who TEXT PRIMARY KEY, count INTEGER NOT NULL, started_at INTEGER NOT NULL);
