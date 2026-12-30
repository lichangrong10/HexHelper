/**
 * HexHelper · 英雄定位标签（AramMeta）
 *
 * 只取 AramMeta tier-list 里每个英雄的 tags，用于首页定位筛选。
 * 每版本只拉一次 tier-list（约 1MB）。
 */
"use strict";

const fs = require("fs");
const path = require("path");
const hexdb = require("./db");

const ROOT = path.join(__dirname, "..");
const CACHE = path.join(ROOT, "_hd_update");
const URL = "https://arammeta.com/api/tier-list.json";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) HaidouHelper/1.0";
const log = (...a) => console.log(...a);

async function get(url, retries = 2) {
  let last;
  for (let i = 0; i < retries; i++) {
    try {
      const ac = new AbortController();
      const t = setTimeout(() => ac.abort(), 60000);
      const r = await fetch(url, { signal: ac.signal, headers: { "user-agent": UA } });
      clearTimeout(t);
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.json();
    } catch (e) {
      last = e;
      await new Promise((r) => setTimeout(r, 500 * (i + 1)));
    }
  }
  throw last;
}

(async function main() {
  const data = hexdb.loadCoreData();
  if (!data) throw new Error("没有读到数据库里的英雄数据");
  const patch = data.patch || "unknown";
  fs.mkdirSync(CACHE, { recursive: true });
  const cacheFile = path.join(CACHE, `hero-roles-${patch}.json`);

  let j;
  if (fs.existsSync(cacheFile)) {
    log("[定位] 使用本版本缓存：" + path.basename(cacheFile));
    j = JSON.parse(fs.readFileSync(cacheFile, "utf8"));
  } else {
    log("[定位] 下载 tier-list（约 1MB）...");
    j = await get(URL);
    fs.writeFileSync(cacheFile, JSON.stringify(j), "utf8");
  }

  const heroRoles = {};
  for (const [id, c] of Object.entries(j.champs || {})) {
    if (Array.isArray(c.tags) && c.tags.length) heroRoles[id] = c.tags;
  }
  if (!Object.keys(heroRoles).length) throw new Error("AramMeta 没有返回英雄定位标签");

  const payload = { patch, updated: new Date().toISOString(), source: "AramMeta", heroRoles };
  hexdb.saveHeroRoles(payload);
  log("[定位] 完成：英雄 " + Object.keys(heroRoles).length + " → data/hexhelper.sqlite");
})().catch((e) => {
  console.error("[定位] 失败（不影响数据更新）：" + (e && e.message));
  process.exit(0);
});
