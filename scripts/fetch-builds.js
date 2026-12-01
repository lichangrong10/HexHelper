/**
 * HexHelper · 出装流派抓取（海斗一图流）
 * 产物：data/builds.js（window.HD_BUILDS = { heroId: [ {key,name,sample,pick,win,core,starter,rec,tips} ] }）
 *
 * 用法：
 *   node scripts/fetch-builds.js
 *   node scripts/fetch-builds.js --local <haidou 缓存目录>   # 离线用现成缓存
 * 一般由 update-data.js 自动调用。
 */
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const CACHE = path.join(ROOT, "_hd_update", "haidou");
const OUT = path.join(ROOT, "data", "builds.js");
const BASE = "https://haidou.zhishitft.cn";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) HaidouHelper/1.0";
const CACHE_DAYS = 7;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);

function localDirArg() {
  const i = process.argv.indexOf("--local");
  return i > 0 ? process.argv[i + 1] : process.env.HD_HAIDOU_DIR || "";
}

async function getText(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const ac = new AbortController();
      const t = setTimeout(() => ac.abort(), 30000);
      const r = await fetch(url, { signal: ac.signal, headers: { "user-agent": UA } });
      clearTimeout(t);
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.text();
    } catch (e) {
      if (i === 2) throw e;
      await sleep(600);
    }
  }
}

function readCache(file) {
  try {
    return fs.readFileSync(file, "utf8");
  } catch (_) {
    return null;
  }
}

function fresh() {
  return (() => {
    try {
      return Date.now() - fs.statSync(path.join(CACHE, "data", "index.json")).mtimeMs < CACHE_DAYS * 86400000;
    } catch (_) {
      return false;
    }
  })();
}

async function ensureSource() {
  const local = localDirArg();
  if (local) {
    const dataDir = path.join(local, "data");
    if (!fs.existsSync(path.join(dataDir, "index.json"))) throw new Error("本地缓存缺少 data/index.json: " + local);
    return { dataDir, mode: "local" };
  }
  if (fresh()) return { dataDir: path.join(CACHE, "data"), mode: "cache" };

  fs.mkdirSync(path.join(CACHE, "data", "heroes"), { recursive: true });
  const indexText = await getText(`${BASE}/data/index.json`);
  fs.writeFileSync(path.join(CACHE, "data", "index.json"), indexText, "utf8");
  const index = JSON.parse(indexText);
  const slugs = (index.guides || []).map((g) => g.slug).filter(Boolean);
  log(`  下载海斗一图流：${slugs.length} 个英雄 ...`);
  for (let i = 0; i < slugs.length; i++) {
    const slug = slugs[i];
    const text = await getText(`${BASE}/data/heroes/${slug}.json`);
    fs.writeFileSync(path.join(CACHE, "data", "heroes", `${slug}.json`), text, "utf8");
    if ((i + 1) % 25 === 0) log(`  已下载 ${i + 1}/${slugs.length}`);
  }
  return { dataDir: path.join(CACHE, "data"), mode: "download" };
}

function pct(v) {
  return typeof v === "number" ? Math.round(v * 1000) / 10 : 0;
}

function itemPairs(list) {
  return (list || [])
    .filter((it) => it && it.id && it.name)
    .map((it) => [Number(it.id), it.name]);
}

/** 补齐 builds 里用到、但 icons/items 里还没有的装备图标（gtimg 64px） */
async function ensureItemIcons(ids) {
  const dir = path.join(ROOT, "icons", "items");
  fs.mkdirSync(dir, { recursive: true });
  const missing = [...new Set(ids)].filter((id) => !fs.existsSync(path.join(dir, `${id}.png`)));
  if (!missing.length) return 0;
  let ok = 0;
  for (let i = 0; i < missing.length; i += 6) {
    const batch = missing.slice(i, i + 6);
    await Promise.all(
      batch.map(async (id) => {
        try {
          const ac = new AbortController();
          const t = setTimeout(() => ac.abort(), 20000);
          const r = await fetch(`https://game.gtimg.cn/images/lol/act/img/item/${id}.png`, {
            signal: ac.signal,
            headers: { "user-agent": UA },
          });
          clearTimeout(t);
          if (!r.ok) return;
          const buf = Buffer.from(await r.arrayBuffer());
          if (buf.length > 500) {
            fs.writeFileSync(path.join(dir, `${id}.png`), buf);
            ok++;
          }
        } catch (_) {}
      })
    );
  }
  return ok;
}

function buildFrom(raw, heroSummary) {
  const items = raw.items || {};
  const coreNames = new Map((items.core || []).map((it) => [Number(it.id), it.name]));
  const core = (raw.coreProfile?.itemIds || [])
    .map((id) => [Number(id), coreNames.get(Number(id))])
    .filter(([, name]) => !!name);
  const augs = {};
  // 优先用该流派自己的海克斯样本；没有时退回该流派的 augmentScores（石头人等英雄只有这份）
  let augSource = raw.augments;
  const hasAug = augSource && ["prismatic", "gold", "silver"].some((r) => (augSource[r] || []).length);
  if (!hasAug && raw.augmentScores) augSource = raw.augmentScores;
  if (augSource) {
    for (const rar of ["prismatic", "gold", "silver"]) {
      const arr = augSource[rar] || [];
      if (arr.length) {
        augs[rar] = arr.map((a) => [Number(a.id), a.rank || 0, pct(a.winRate), pct(a.pickRate), a.sampleCount || 0]);
      }
    }
  }
  const recAll = itemPairs(items.recommended).slice(0, 6);
  const bootRaw = (items.recommended || []).find((it) => it.source === "routeBoots")
    || (items.recommended || []).find((it) => /靴|鞋|胫甲/.test(it.name || ""));
  const boots = bootRaw
    ? [Number(bootRaw.id), bootRaw.name, pct(bootRaw.winRate), pct(bootRaw.pickRate), bootRaw.sampleCount || 0]
    : null;
  return {
    key: raw.key,
    name: raw.name,
    sample: raw.sampleCount || 0,
    pick: pct(raw.pickRate),
    win: pct(raw.winRate),
    core,
    starter: itemPairs(items.starter),
    starterStats: raw.starter
      ? { sample: raw.starter.sampleCount || 0, pick: pct(raw.starter.pickRate), win: pct(raw.starter.winRate) }
      : null,
    rec: recAll,
    boots,
    augments: Object.keys(augs).length ? augs : null,
    tips: Array.isArray(heroSummary) ? heroSummary.filter(Boolean) : [],
  };
}

(async function main() {
  try {
    const { dataDir, mode } = await ensureSource();
    const index = JSON.parse(fs.readFileSync(path.join(dataDir, "index.json"), "utf8"));
    const guides = index.guides || [];
    const out = {};
    const skill = {};
    let heroCount = 0;
    let buildCount = 0;

    for (const guide of guides) {
      const file = path.join(dataDir, "heroes", `${guide.slug}.json`);
      let hero;
      try {
        hero = JSON.parse(fs.readFileSync(file, "utf8"));
      } catch (_) {
        continue;
      }
      const id = Number(hero.hero?.id ?? guide.id);
      if (!id) continue;
      const summary = hero.gameplay?.summary || [];
      const builds = (hero.builds || []).map((b) => buildFrom(b, summary)).filter((b) => b.core.length);
      if (!builds.length) continue;
      out[String(id)] = builds;
      if (hero.skillOrder) skill[String(id)] = String(hero.skillOrder);
      heroCount++;
      buildCount += builds.length;
    }

    if (heroCount < 100) throw new Error(`只解析到 ${heroCount} 个英雄，判定失败`);
    const json = JSON.stringify(out);
    fs.writeFileSync(
      OUT,
      "/* 自动生成，请勿手改。来源：海斗一图流（haidou.zhishitft.cn），仅个人参考 */\n" +
        "window.HD_BUILDS=" + json + ";\n" +
        "window.HD_SKILL=" + JSON.stringify(skill) + ";\n",
      "utf8"
    );
    log(`完成（${mode}）：${heroCount} 个英雄 / ${buildCount} 套流派 → ${OUT}（${(fs.statSync(OUT).size / 1024).toFixed(0)} KB）`);

    const ids = [];
    for (const builds of Object.values(out)) {
      for (const b of builds) for (const [id] of [...b.core, ...b.starter, ...b.rec]) ids.push(id);
    }
    const added = await ensureItemIcons(ids);
    if (added) log(`  补齐装备图标 ${added} 张 → icons/items/`);
  } catch (e) {
    console.error("[流派] 失败：" + e.message + "（不影响其他功能）");
    process.exit(0);
  }
})();
