/**
 * HexHelper · 鞋子对比数据（AramMeta）
 *
 * 每个英雄从 AramMeta 英雄详情里取 boots.top（最多 3 双），
 * 写入 data/hexhelper.sqlite；每个版本只抓一次，缓存到 _hd_update。
 *
 * 数据：Data: AramMeta (https://arammeta.com)
 */
"use strict";

const fs = require("fs");
const path = require("path");
const hexdb = require("./db");

const ROOT = path.join(__dirname, "..");
const CACHE = path.join(ROOT, "_hd_update");
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) HaidouHelper/1.0";
const CONCURRENCY = 4;

const log = (...a) => console.log(...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, retries = 2) {
  let last;
  for (let i = 0; i < retries; i++) {
    try {
      const ac = new AbortController();
      const t = setTimeout(() => ac.abort(), 30000);
      const r = await fetch(url, { signal: ac.signal, headers: { "user-agent": UA } });
      clearTimeout(t);
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.json();
    } catch (e) {
      last = e;
      await sleep(500 * (i + 1));
    }
  }
  throw last;
}

(async function main() {
  const data = hexdb.loadCoreData();
  if (!data) throw new Error("没有读到数据库里的英雄数据");
  const patch = data.patch || "unknown";
  const itemName = data.items || {};
  const ids = data.heroes.map((h) => String(h.i));
  fs.mkdirSync(CACHE, { recursive: true });
  const cacheFile = path.join(CACHE, `boots-${patch}.json`);

  let heroes;
  if (fs.existsSync(cacheFile)) {
    log("[鞋子] 使用本版本缓存：" + path.basename(cacheFile));
    heroes = JSON.parse(fs.readFileSync(cacheFile, "utf8")).heroes || {};
  } else {
    heroes = {};
    let done = 0;
    const queue = ids.slice();
    const workers = Array.from({ length: CONCURRENCY }, async () => {
      while (queue.length) {
        const id = queue.shift();
        try {
          const j = await get("https://arammeta.com/api/champions/" + id + ".json");
          const list = (j.boots && j.boots.top) || [];
          const boots = [];
          for (const b of list) {
            const iid = Number(b.items?.[0]?.id || b.slug);
            if (!iid) continue;
            boots.push([
              iid,
              itemName[iid] || b.name_zh || ("鞋子#" + iid),
              b.g || 0,
              Math.round((b.wr || 0) * 1000) / 10,
              Math.round((b.lift || 0) * 1000) / 10,
              Math.round((b.pick || 0) * 1000) / 10,
            ]);
          }
          if (boots.length) heroes[id] = boots;
        } catch (e) {
          // 单英雄失败不影响整体
        }
        done++;
        if (done % 25 === 0) log("  鞋子 " + done + "/" + ids.length);
        await sleep(80);
      }
    });
    await Promise.all(workers);
    fs.writeFileSync(cacheFile, JSON.stringify({ patch, heroes }), "utf8");
  }

  const payload = { patch, updated: new Date().toISOString(), source: "AramMeta", heroes };
  hexdb.saveBoots(payload);
  const pairs = Object.values(heroes).reduce((n, l) => n + l.length, 0);
  log("[鞋子] 完成：英雄 " + Object.keys(heroes).length + "，鞋子 " + pairs + " 条 → data/hexhelper.sqlite");
})().catch((e) => {
  console.error("[鞋子] 失败（不影响数据更新）：" + (e && e.message));
  process.exit(0);
});
