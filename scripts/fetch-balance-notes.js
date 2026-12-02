/**
 * HexHelper · 自动抓取平衡改动
 *
 * 数据来源：LoL Wiki 的补丁页（ARAM: Mayhem 段落）。
 * 只提取带明确“旧值 ⇒ 新值”的英雄 / 海克斯改动，自动映射中文名并写入
 * data/announcements.js 的 balance 数组；抓不到就跳过，不猜测。
 *
 * 用法：node scripts/fetch-balance-notes.js
 * 由 update-data.js 在生成公告后自动调用；失败不影响数据更新。
 */
"use strict";

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const DATA_JS = path.join(ROOT, "data", "data.js");
const ANN_JS = path.join(ROOT, "data", "announcements.js");
const CACHE = path.join(ROOT, "_hd_update");
const API = "https://wiki.leagueoflegends.com/en-us/api.php?action=parse&prop=wikitext&format=json&formatversion=2&page=";

function log(...args) { console.log("[公告]", ...args); }

function readWindowVar(file, name) {
  try {
    const text = fs.readFileSync(file, "utf8");
    const at = text.indexOf(name + "=");
    if (at < 0) return null;
    const start = at + name.length + 1;
    const end = text.lastIndexOf(";");
    return JSON.parse(text.slice(start, end).trim());
  } catch (_) {
    return null;
  }
}

function findEdge() {
  const roots = [
    process.env["ProgramFiles(x86)"],
    process.env.ProgramFiles,
    process.env.LOCALAPPDATA,
  ].filter(Boolean);
  for (const root of roots) {
    const p = path.join(root, "Microsoft", "Edge", "Application", "msedge.exe");
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function decodeHtml(s) {
  return String(s)
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function edgeJson(url) {
  const edge = findEdge();
  if (!edge) throw new Error("没有找到 Microsoft Edge，无法抓取 Wiki");
  let out = "";
  try {
    out = execFileSync(edge, [
      "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
      "--virtual-time-budget=6000", "--dump-dom", url,
    ], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 60000, windowsHide: true, stdio: ["ignore", "pipe", "ignore"] });
  } catch (e) {
    out = e.stdout ? String(e.stdout) : "";
  }
  if (!out) throw new Error("Wiki 页面没有返回内容");
  const m = out.match(/<pre[^>]*>([\s\S]*?)<\/pre>/i);
  const text = decodeHtml(m ? m[1] : out).trim();
  if (!text || (text[0] !== "{" && text[0] !== "[")) throw new Error("Wiki 返回的不是 JSON");
  return JSON.parse(text);
}

async function getJson(url) {
  try {
    const signal = (typeof AbortSignal !== "undefined" && AbortSignal.timeout) ? AbortSignal.timeout(20000) : undefined;
    const r = await fetch(url, { headers: { "User-Agent": "HexHelper/1.0", "Accept": "application/json" }, signal });
    const text = await r.text();
    const t = text.trim();
    if (r.ok && (t[0] === "{" || t[0] === "[")) return JSON.parse(t);
  } catch (_) {}
  return edgeJson(url);
}

function normName(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/^new:\s*/, "")
    .replace(/^the\s+/, "")
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function cleanDetail(s) {
  return String(s)
    .replace(/'''|''/g, "")
    .replace(/\{\{[^}]+\}\}/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const METRIC_CN = new Map([
  ["damage taken", "承受伤害"],
  ["incoming damage", "受到伤害"],
  ["damage received", "受到伤害"],
  ["damage dealt", "造成伤害"],
  ["outgoing damage", "造成伤害"],
  ["tenacity", "韧性"],
  ["shield modifier", "护盾效果"],
  ["total attack speed increase", "总攻速加成"],
  ["attack speed", "攻速"],
  ["basic attack damage percent", "普攻伤害比例"],
  ["damage", "伤害"],
  ["cooldown", "冷却时间"],
  ["mana cost", "法力消耗"],
  ["movement speed", "移动速度"],
  ["health", "生命值"],
  ["healing", "治疗量"],
  ["armor", "护甲"],
  ["magic resist", "魔抗"],
  ["range", "射程"],
]);

function metricLabel(metric) {
  return METRIC_CN.get(String(metric || "").trim().toLowerCase()) || metric;
}

function parseMayhem(wikitext) {
  const lines = String(wikitext || "").split(/\r?\n/);
  const out = { champions: [], augments: [] };
  let inSection = false;
  let mode = null;
  let current = null;
  for (const line of lines) {
    if (/^===\s*ARAM:\s*Mayhem\s*===\s*$/i.test(line)) { inSection = true; continue; }
    if (!inSection) continue;
    if (/^={2,3}[^=]/.test(line)) break;

    const top = line.match(/^\*\s+(Champions|Augments)\s*$/i);
    if (top) {
      mode = top[1].toLowerCase();
      current = null;
      continue;
    }
    if (/^\*\s+\S/.test(line) && !/^\*\*/.test(line)) {
      mode = null;
      current = null;
      continue;
    }
    if (!mode) continue;

    const name = line.match(/^\*\*\s+(.+?)\s*$/);
    if (name) {
      const raw = name[1].trim();
      if (/^New:\s*/i.test(raw)) { current = null; continue; }
      current = { raw, details: [] };
      out[mode].push(current);
      continue;
    }
    const detail = line.match(/^\*\*\*\s+(.+?)\s*$/);
    if (detail && current) current.details.push(detail[1].trim());
  }
  return out;
}

function parseDetail(detail) {
  const m = String(detail || "").match(/^([^:：]+)[:：]\s*(.+?)\s*(?:⇒|→|->)\s*(.+)$/);
  if (!m) return null;
  return { metric: m[1].trim(), old: m[2].trim(), next: m[3].trim() };
}

function detailChange(metric, old, next) {
  const m = String(metric || "").toLowerCase();
  const first = (s) => String(s).split("+")[0];
  const nums = (s) => (first(s).match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
  const a = nums(old);
  const b = nums(next);
  if (!a.length || !b.length) return "adjust";
  const o = a[a.length - 1];
  const n = b[b.length - 1];
  if (o === n) return "adjust";

  if (/(damage taken|incoming damage|damage received)/.test(m)) return n < o ? "buff" : "nerf";
  if (/(cooldown|mana cost|cast time|cost|slow|stun|root|channel)/.test(m)) return n < o ? "buff" : "nerf";
  if (/(tenacity|shield|attack speed|movement speed|health|healing|armor|magic resist|ability haste|damage dealt|outgoing damage|damage|percent|ratio|range)/.test(m)) return n > o ? "buff" : "nerf";
  return n > o ? "buff" : "nerf";
}

function mergeChange(dirs) {
  if (dirs.includes("nerf")) return "nerf";
  if (dirs.includes("buff")) return "buff";
  return "adjust";
}

async function resolvePage(patch) {
  const base = String(patch || "").split(".").slice(0, 2).join(".");
  if (!base) return null;
  const candidates = ["V" + base];
  if (/^1\d\./.test(base)) candidates.push("V2" + base.slice(1));
  for (const page of candidates) {
    try {
      const j = await getJson(API + encodeURIComponent(page));
      const text = j && j.parse && j.parse.wikitext;
      if (text && /ARAM:\s*Mayhem/i.test(text)) return { title: page, wikitext: text };
    } catch (_) {}
  }
  return null;
}

async function getChampionMap() {
  const versions = await getJson("https://ddragon.leagueoflegends.com/api/versions.json");
  const version = Array.isArray(versions) && versions[0] ? versions[0] : "16.23.1";
  const j = await getJson("https://ddragon.leagueoflegends.com/cdn/" + version + "/data/en_US/champion.json");
  const map = new Map();
  for (const c of Object.values((j && j.data) || {})) {
    if (c && c.name && c.key) map.set(normName(c.name), String(c.key));
  }
  return map;
}

async function getAugmentMap() {
  const list = await getJson("https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/cherry-augments.json");
  const map = new Map();
  for (const a of Array.isArray(list) ? list : []) {
    if (a && a.nameTRA) map.set(normName(a.nameTRA), String(a.id));
    if (a && a.augmentNameId) map.set(normName(a.augmentNameId.replace(/^ARAM_/, "")), String(a.id));
  }
  return map;
}

(async () => {
  const data = readWindowVar(DATA_JS, "window.HD_DATA");
  if (!data) { log("没有读到 data/data.js，跳过"); return; }

  const page = await resolvePage(data.patch);
  if (!page) { log("没有找到对应补丁页（尝试过 V" + data.patch + "），跳过"); return; }
  log("使用补丁页：" + page.title);

  const groups = parseMayhem(page.wikitext);
  const championMap = await getChampionMap().catch(() => new Map());
  const augmentMap = await getAugmentMap().catch(() => new Map());
  const heroName = new Map((data.heroes || []).map((h) => [String(h.i), h.s || h.n]));
  const augName = new Map(Object.entries(data.augs || {}).map(([id, v]) => [String(id), Array.isArray(v) ? v[0] : (v && v.name) || ""]));

  const items = [];
  const add = (category, group) => {
    const details = group.details.map(parseDetail).filter(Boolean);
    if (!details.length) return;
    const parts = [];
    const dirs = [];
    for (const d of details) {
      const dir = detailChange(d.metric, d.old, d.next);
      dirs.push(dir);
      parts.push(cleanDetail(metricLabel(d.metric) + ": " + d.old + " → " + d.next));
    }
    const key = normName(group.raw);
    let name = group.raw;
    let iconId = "";
    if (category === "hero") {
      const id = championMap.get(key);
      if (id) {
        iconId = String(id);
        if (heroName.get(id)) name = heroName.get(id);
      }
    } else {
      const id = augmentMap.get(key);
      if (id) {
        iconId = String(id);
        if (augName.get(id)) name = augName.get(id);
      }
    }
    items.push({
      patch: String(data.patch),
      sourcePatch: page.title.replace(/^V/, ""),
      category,
      id: iconId,
      name,
      change: mergeChange(dirs),
      detail: parts.join("；"),
      source: "LoL Wiki",
      sourceUrl: "https://wiki.leagueoflegends.com/en-us/" + encodeURIComponent(page.title) + "#ARAM:_Mayhem",
      auto: true,
    });
  };
  groups.champions.forEach((g) => add("hero", g));
  groups.augments.forEach((g) => add("augment", g));

  if (!items.length) { log("补丁页没有解析到明确的平衡改动，保留现有公告"); return; }

  const ann = readWindowVar(ANN_JS, "window.HD_ANNOUNCEMENTS") || {};
  const oldBalance = Array.isArray(ann.balance) ? ann.balance : [];
  const kept = oldBalance.filter((b) => !(b && b.auto && String(b.patch) === String(data.patch)));
  ann.balance = kept.concat(items);
  const text = "/* 自动生成，请勿手改。更新公告；数据来源 aramhex-data（CC BY-NC 4.0） */\n" +
    "window.HD_ANNOUNCEMENTS=" + JSON.stringify(ann) + ";\n";
  fs.mkdirSync(path.dirname(ANN_JS), { recursive: true });
  fs.writeFileSync(ANN_JS, text, "utf8");
  log("写入 " + items.length + " 条平衡改动（" + page.title + "）");
})().catch((e) => {
  log("抓取失败（不影响数据）：" + (e && e.message ? e.message : e));
});
