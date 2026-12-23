/**
 * HexHelper · SQLite 读写
 * 更新脚本和写库入口都通过这里访问 data/hexhelper.sqlite。
 */
"use strict";

const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");

const ROOT = path.join(__dirname, "..");
const DB_PATH = path.join(ROOT, "data", "hexhelper.sqlite");
const SCHEMA = path.join(ROOT, "db", "schema.sql");
const BALANCE_JSON = path.join(ROOT, "data", "announcements-balance.json");

function parseJson(text, fallback) {
  if (!text) return fallback;
  try { return JSON.parse(text); } catch (_) { return fallback; }
}

function readJsonFile(file, fallback) {
  try {
    if (!fs.existsSync(file)) return fallback;
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (_) {
    return fallback;
  }
}

function ensureDb() {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec(fs.readFileSync(SCHEMA, "utf8"));
  db.close();
}

function withDb(readonly, fn) {
  if (!readonly) ensureDb();
  if (readonly && !fs.existsSync(DB_PATH)) return null;
  const db = new DatabaseSync(DB_PATH, readonly ? { readOnly: true } : {});
  try {
    return fn(db);
  } finally {
    db.close();
  }
}

function kvGet(db, key) {
  const row = db.prepare("SELECT value FROM kv WHERE key = ?").get(key);
  return row ? parseJson(row.value, null) : null;
}

function kvSet(db, key, value) {
  db.prepare("INSERT INTO kv(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .run(key, JSON.stringify(value));
}

function loadCoreData() {
  return withDb(true, (db) => {
    const meta = kvGet(db, "meta");
    if (!meta) return null;
    const heroes = db.prepare("SELECT payload FROM heroes ORDER BY rank ASC").all()
      .map((row) => parseJson(row.payload, null))
      .filter(Boolean);
    return Object.assign({}, meta, { heroes });
  });
}

function loadAnnouncements() {
  return withDb(true, (db) => kvGet(db, "announcements"));
}

function mergeBalance(announcements) {
  const current = announcements && Array.isArray(announcements.balance) ? announcements.balance : [];
  const manualFile = readJsonFile(BALANCE_JSON, null);
  const manuals = Array.isArray(manualFile)
    ? manualFile
    : current.filter((b) => b && b.auto !== true);
  if (!fs.existsSync(BALANCE_JSON)) {
    fs.writeFileSync(BALANCE_JSON, JSON.stringify(manuals, null, 2) + "\n", "utf8");
  }
  const autos = current.filter((b) => b && b.auto === true);
  const keyOf = (b) => [b.patch, b.category, b.id || "", b.name || "", b.detail || ""].join("|");
  const seen = new Set(autos.map(keyOf));
  const extra = manuals.filter((b) => b && !seen.has(keyOf(b)));
  return autos.concat(extra);
}

function saveCoreData(payload) {
  withDb(false, (db) => {
    const meta = {
      v: payload.v || 1,
      patch: payload.patch || "",
      mode: payload.mode || "normal",
      updated: payload.updated || null,
      generatedAt: payload.generatedAt || null,
      coreAsOf: payload.coreAsOf || null,
      matches: payload.matches || null,
      items: payload.items || {},
      spells: payload.spells || {},
      augs: payload.augs || {},
    };
    const heroes = Array.isArray(payload.heroes) ? payload.heroes : [];
    const ids = heroes.map((h) => String(h.i));
    db.exec("BEGIN");
    kvSet(db, "meta", meta);
    db.exec("DELETE FROM heroes");
    const putHero = db.prepare("INSERT INTO heroes(id, rank, payload) VALUES (?, ?, ?)");
    const putGuide = db.prepare(
      "INSERT OR IGNORE INTO hero_guide(hero_id, builds, skill_order, boots, ameta, skills, destiny) VALUES (?, '[]', NULL, NULL, NULL, NULL, NULL)"
    );
    for (const hero of heroes) {
      const id = String(hero.i);
      putHero.run(id, Number(hero.r) || 999, JSON.stringify(hero));
      putGuide.run(id);
    }
    if (ids.length) {
      const placeholders = ids.map(() => "?").join(",");
      db.prepare("DELETE FROM hero_guide WHERE hero_id NOT IN (" + placeholders + ")").run(...ids);
    } else {
      db.exec("DELETE FROM hero_guide");
    }
    db.exec("COMMIT");
  });
}

function saveAnnouncements(announcements) {
  const out = announcements && typeof announcements === "object"
    ? announcements
    : { v: 1, entries: [], balance: [] };
  out.balance = mergeBalance(out);
  withDb(false, (db) => kvSet(db, "announcements", out));
  return out;
}

function saveGuideMap(column, values, stringify) {
  const allowed = { builds: true, skill_order: true, boots: true, ameta: true, skills: true, destiny: true };
  if (!allowed[column]) throw new Error("未知字段 " + column);
  withDb(false, (db) => {
    const rows = db.prepare("SELECT hero_id FROM hero_guide").all();
    const stmt = db.prepare("UPDATE hero_guide SET " + column + " = ? WHERE hero_id = ?");
    db.exec("BEGIN");
    for (const row of rows) {
      const raw = values ? values[row.hero_id] : null;
      let stored;
      if (column === "builds") stored = JSON.stringify(Array.isArray(raw) ? raw : []);
      else stored = raw == null || raw === "" ? null : (stringify ? JSON.stringify(raw) : String(raw));
      stmt.run(stored, row.hero_id);
    }
    db.exec("COMMIT");
  });
}

function saveBuilds(builds, skillOrder) {
  saveGuideMap("builds", builds || {}, true);
  saveGuideMap("skill_order", skillOrder || {}, false);
}

function saveAmeta(payload) {
  withDb(false, (db) => {
    kvSet(db, "ameta_meta", payload ? {
      patch: payload.patch || null,
      updated: payload.updated || null,
      source: payload.source || "AramMeta",
    } : null);
  });
  saveGuideMap("ameta", (payload && payload.heroes) || {}, true);
}

function saveBoots(payload) {
  withDb(false, (db) => {
    kvSet(db, "boots_meta", payload ? {
      patch: payload.patch || null,
      updated: payload.updated || null,
      source: payload.source || "AramMeta",
    } : null);
  });
  saveGuideMap("boots", (payload && payload.heroes) || {}, true);
}

function saveDestiny(payload) {
  withDb(false, (db) => kvSet(db, "destiny", payload || null));
  saveGuideMap("destiny", (payload && payload.heroes) || {}, true);
}

function saveAugText(map) {
  withDb(false, (db) => kvSet(db, "aug_text", map || {}));
}

function saveSkills(map) {
  saveGuideMap("skills", map || {}, true);
}

module.exports = {
  DB_PATH,
  loadCoreData,
  loadAnnouncements,
  mergeBalance,
  saveCoreData,
  saveAnnouncements,
  saveBuilds,
  saveAmeta,
  saveBoots,
  saveDestiny,
  saveAugText,
  saveSkills,
};
