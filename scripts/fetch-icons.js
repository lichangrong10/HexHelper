/**
 * HexHelper · 图标下载脚本
 *
 * 图标来源：
 *  - 英雄头像：CommunityDragon（Riot 官方 CDN）
 *  - 海克斯图标：游戏内图标（aramgg 图标 CDN；缺图时用 haidoubang 图标表补齐，再缺用通用/文字占位）
 *  - 装备图标：腾讯官方静态资源（item_metadata.json 里的 icon 地址）
 *  - 召唤师技能：Data Dragon 官方 CDN
 *
 * 用法：node scripts/fetch-icons.js   （一般由 update-data.js 自动调用，不用手动跑）
 */
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const ICONS = path.join(ROOT, "icons");
const CH_DIR = path.join(ICONS, "champions");
const AU_DIR = path.join(ICONS, "augments");
const IT_DIR = path.join(ICONS, "items");
const SP_DIR = path.join(ICONS, "spells");
const SK_DIR = path.join(ICONS, "skills");
const SLUG_FILE = path.join(ICONS, "augment-slugs.json");
const SP_SPELLS = path.join(ICONS, "spells.json");
const MANIFEST = path.join(ICONS, "manifest.json");
const DATA_JS = path.join(ROOT, "data", "data.js");
const ARAMGG_LIST = "https://aramgg.com/zh-CN/augments/";
const HDB = "https://haidoubang.com";
const CH_URL = (id) => "https://cdn.communitydragon.org/latest/champion/" + id + "/square";
const SK_URL = (id, slot) => "https://cdn.communitydragon.org/latest/champion/" + id + "/ability-icon/" + slot;
const AU_URL = (slug) => "https://cdn.dtodo.cn/hextech/augment-icons/" + slug + "_large.png";
const GEN_URL = (slug) => "https://cdn.dtodo.cn/hextech/augment-icons/" + slug + ".png";
const GENERIC_ICONS = {
  prismatic: "genericabilityaugmenticon_prismatic",
  gold: "genericabilityaugmenticon_gold",
  silver: "genericabilityaugmenticon_silver",
};
const IT_URL = (id) => "https://game.gtimg.cn/images/lol/act/img/item/" + id + ".png";
const DD = "https://ddragon.leagueoflegends.com";
const SPELL_FALLBACK = { 1: "净化", 3: "虚弱", 4: "闪现", 6: "幽灵疾步", 7: "治疗术", 12: "传送", 13: "清晰术", 14: "点燃", 21: "屏障", 30: "护驾", 31: "魄罗投掷", 32: "标记" };
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) HaidouHelper/1.0";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function log(...a) { console.log(...a); }

async function get(url, retries = 3) {
  let lastErr;
  for (let i = 0; i < retries; i++) {
    try {
      const ac = new AbortController();
      const t = setTimeout(() => ac.abort(), 25000);
      const r = await fetch(url, { signal: ac.signal, headers: { "user-agent": UA } });
      clearTimeout(t);
      if (!r.ok) throw new Error("HTTP " + r.status);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) {
      lastErr = e;
      await sleep(400 * (i + 1));
    }
  }
  throw lastErr;
}

function readJsonSafe(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch (_) { return fallback; }
}

function readDataJs() {
  try {
    const txt = fs.readFileSync(DATA_JS, "utf8").replace(/^[\s\S]*?window\.HD_DATA=/, "").replace(/;?\s*$/, "");
    return JSON.parse(txt);
  } catch (_) {
    return null;
  }
}

async function fetchSpellMap() {
  try {
    const vers = JSON.parse((await get(DD + "/api/versions.json")).toString("utf8"));
    const ver = vers[0];
    const j = JSON.parse((await get(DD + "/cdn/" + ver + "/data/zh_CN/summoner.json")).toString("utf8"));
    const map = {};
    for (const s of Object.values(j.data)) {
      if (!s || !s.key) continue;
      map[s.key] = { name: s.name, image: s.image.full };
    }
    return { ver, map };
  } catch (e) {
    log("  [!] 召唤师技能数据拉取失败：" + e.message);
    return { ver: null, map: null };
  }
}

async function buildSlugMap() {
  const old = readJsonSafe(SLUG_FILE, null);
  const fresh = old && Date.now() - (old.fetchedAt || 0) < 7 * 86400000;
  if (fresh) { log("  使用 7 天内的图标映射（" + Object.keys(old.map).length + " 个）"); return old.map; }

  log("  抓取海克斯图标映射 ...");
  try {
    const html = (await get(ARAMGG_LIST)).toString("utf8");
    const map = {};
    const re = /\/zh-CN\/augments\/(\d+)[\s\S]{0,400}?augment-icons\/([a-z0-9_]+)_(?:small|large)\.png/g;
    let m;
    while ((m = re.exec(html))) {
      const id = m[1], slug = m[2];
      if (!map[id]) map[id] = slug;
    }
    const count = Object.keys(map).length;
    if (count < 20) throw new Error("只解析到 " + count + " 个图标映射");
    fs.writeFileSync(SLUG_FILE, JSON.stringify({ fetchedAt: Date.now(), map }, null, 0), "utf8");
    log("  映射完成：" + count + " 个");
    return map;
  } catch (e) {
    log("  [!] 图标映射抓取失败：" + e.message + "（继续使用旧映射）");
    return old ? old.map : {};
  }
}

async function downloadMany(tasks, label, minSize = 3000) {
  let ok = 0, skip = 0, fail = 0;
  const queue = tasks.slice();
  const workers = Array.from({ length: 6 }, async () => {
    while (queue.length) {
      const t = queue.shift();
      if (fs.existsSync(t.file) && fs.statSync(t.file).size > minSize) { skip++; continue; }
      try {
        const buf = await get(t.url);
        if (buf.length < 200) throw new Error("空文件");
        fs.writeFileSync(t.file, buf);
        ok++;
      } catch (e) {
        fail++;
      }
    }
  });
  await Promise.all(workers);
  log("  " + label + "：新增 " + ok + "，已存在 " + skip + "，失败 " + fail);
  return { ok, skip, fail };
}

async function buildHaidoubangIconMap() {
  try {
    const home = (await get(HDB + "/")).toString("utf8");
    const jsPath = home.match(/\/assets\/index-[A-Za-z0-9_-]+\.js/);
    if (!jsPath) return null;
    const js = (await get(HDB + jsPath[0])).toString("utf8");
    const jsonPath = js.match(/\/assets\/augment-icons-[A-Za-z0-9_-]+\.json/);
    if (!jsonPath) return null;
    const data = JSON.parse((await get(HDB + jsonPath[0])).toString("utf8"));
    const versions = Object.keys(data).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    const latest = data[versions[versions.length - 1]];
    log("  haidoubang 映射：" + Object.keys(latest || {}).length + " 个（" + versions[versions.length - 1] + "）");
    return latest;
  } catch (e) {
    log("  [!] haidoubang 图标映射失败：" + e.message);
    return null;
  }
}

async function fillFromHaidoubang(data) {
  const map = await buildHaidoubangIconMap();
  if (!map || !data || !data.augs) return;
  let ok = 0, skip = 0;
  for (const id of Object.keys(data.augs)) {
    const file = path.join(AU_DIR, id + ".png");
    if (fs.existsSync(file) && fs.statSync(file).size > 1000) continue;
    const rel = map[id];
    if (!rel) { skip++; continue; }
    try {
      const buf = await get(HDB + rel);
      if (buf.length > 1000) {
        fs.writeFileSync(file, buf);
        ok++;
      } else skip++;
    } catch (_) { skip++; }
  }
  log("  haidoubang 补图：新增 " + ok + "，跳过 " + skip);
}

( async function main() {
  fs.mkdirSync(CH_DIR, { recursive: true });
  fs.mkdirSync(AU_DIR, { recursive: true });
  fs.mkdirSync(IT_DIR, { recursive: true });
  fs.mkdirSync(SP_DIR, { recursive: true });
  fs.mkdirSync(SK_DIR, { recursive: true });

  const data = readDataJs();
  const heroIds = data ? data.heroes.map((h) => Number(h.i)).filter((n) => Number.isFinite(n)) : [];
  const itemIds = data && data.items ? Object.keys(data.items).filter((id) => /^\d+$/.test(id)) : [];

  log("[图标] 准备映射 ...");
  const map = await buildSlugMap();

  log("[图标] 下载英雄头像（官方 CDN）...");
  if (!heroIds.length) {
    log("  [!] 没有读到 data/data.js，先运行更新数据脚本。");
  } else {
    await downloadMany(
      heroIds.map((id) => ({ url: CH_URL(id), file: path.join(CH_DIR, id + ".png") })),
      "英雄头像 " + heroIds.length + " 个"
    );
  }

  log("[图标] 下载技能图标（Q/W/E/R，官方 CDN）...");
  if (heroIds.length) {
    const slots = ["q", "w", "e", "r"];
    const tasks = [];
    for (const id of heroIds) {
      for (const slot of slots) {
        tasks.push({ url: SK_URL(id, slot), file: path.join(SK_DIR, String(id), slot + ".png") });
      }
    }
    fs.mkdirSync(SK_DIR, { recursive: true });
    for (const id of heroIds) fs.mkdirSync(path.join(SK_DIR, String(id)), { recursive: true });
    await downloadMany(tasks, "技能图标 " + tasks.length + " 个", 300);
  } else {
    log("  [!] 跳过（没有英雄列表）");
  }

  log("[图标] 下载海克斯图标 ...");
  const augTasks = Object.keys(map).map((id) => ({
    url: AU_URL(map[id]),
    file: path.join(AU_DIR, id + ".png")
  }));
  if (augTasks.length) await downloadMany(augTasks, "海克斯图标 " + augTasks.length + " 个");
  else log("  [!] 跳过（没有映射）");

  log("[图标] 用 haidoubang 补全缺失海克斯 ...");
  await fillFromHaidoubang(data);

  log("[图标] 补全缺失海克斯（通用品质图标）...");
  await downloadMany(
    Object.entries(GENERIC_ICONS).map(([rar, slug]) => ({
      url: GEN_URL(slug),
      file: path.join(AU_DIR, "generic-" + rar + ".png"),
    })),
    "通用品质图标 3 个",
    200
  );
  if (data && data.augs) {
    let copied = 0;
    for (const [id, v] of Object.entries(data.augs)) {
      const file = path.join(AU_DIR, id + ".png");
      if (fs.existsSync(file) && fs.statSync(file).size > 200) continue;
      const rarity = Array.isArray(v) ? v[1] : null;
      const rar = (rarity === "棱彩" || rarity === "prismatic") ? "prismatic"
        : (rarity === "黄金" || rarity === "gold") ? "gold"
        : (rarity === "白银" || rarity === "silver") ? "silver" : "";
      const src = rar ? path.join(AU_DIR, "generic-" + rar + ".png") : null;
      if (src && fs.existsSync(src)) {
        fs.copyFileSync(src, file);
        copied++;
      }
    }
    log("  补全 " + copied + " 个缺失图标（通用品质图）");
  }

  log("[图标] 下载装备图标（腾讯官方资源）...");
  if (!itemIds.length) {
    log("  [!] data/data.js 里还没有装备数据，先更新数据。");
  } else {
    await downloadMany(
      itemIds.map((id) => ({ url: IT_URL(id), file: path.join(IT_DIR, id + ".png") })),
      "装备图标 " + itemIds.length + " 个",
      500
    );
  }

  log("[图标] 下载召唤师技能图标（Data Dragon）...");
  const sp = await fetchSpellMap();
  if (sp.map && sp.ver) {
    const entries = Object.entries(sp.map);
    await downloadMany(
      entries.map(([id, v]) => ({
        url: DD + "/cdn/" + sp.ver + "/img/spell/" + v.image,
        file: path.join(SP_DIR, id + ".png")
      })),
      "召唤师技能 " + entries.length + " 个",
      500
    );
    const names = {};
    for (const [id, v] of entries) names[id] = v.name;
    const oldNames = readJsonSafe(SP_SPELLS, null);
    if (JSON.stringify(oldNames) !== JSON.stringify(names)) {
      fs.writeFileSync(SP_SPELLS, JSON.stringify(names, null, 2), "utf8");
    }
  } else if (!fs.existsSync(SP_SPELLS)) {
    fs.writeFileSync(SP_SPELLS, JSON.stringify(SPELL_FALLBACK, null, 2), "utf8");
  }

  const countDir = (d) => (fs.existsSync(d) ? fs.readdirSync(d).filter((f) => f.endsWith(".png")).length : 0);
  const countPng = (d) => {
    if (!fs.existsSync(d)) return 0;
    let n = 0;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.isDirectory()) n += countPng(path.join(d, e.name));
      else if (e.name.endsWith(".png")) n++;
    }
    return n;
  };
  const counts = {
    champions: countDir(CH_DIR),
    skills: countPng(SK_DIR),
    augments: countDir(AU_DIR),
    items: countDir(IT_DIR),
    spells: countDir(SP_DIR),
  };
  const oldManifest = readJsonSafe(MANIFEST, null);
  const changed = !oldManifest || ["champions", "skills", "augments", "items", "spells"].some((k) => oldManifest[k] !== counts[k]);
  if (changed) {
    fs.writeFileSync(MANIFEST, JSON.stringify({
      updatedAt: new Date().toISOString(),
      ...counts,
    }, null, 2), "utf8");
  }
  log("[图标] 完成：英雄 " + counts.champions + "，技能 " + counts.skills + "，海克斯 " + counts.augments + "，装备 " + counts.items + "，召唤师技能 " + counts.spells);
})().catch((e) => {
  console.error("[图标] 失败：" + (e && e.message));
  process.exit(0); // 图标失败不影响数据更新
});
