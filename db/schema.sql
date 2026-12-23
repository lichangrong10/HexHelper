PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS kv (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS heroes (
  id TEXT PRIMARY KEY,
  rank INTEGER NOT NULL,
  payload TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS hero_guide (
  hero_id TEXT PRIMARY KEY,
  builds TEXT NOT NULL,
  skill_order TEXT,
  boots TEXT,
  ameta TEXT,
  skills TEXT,
  destiny TEXT
);
