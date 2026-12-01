/**
 * HexHelper · 鞋子对比数据（AramMeta）
 *
 * 每个英雄从 AramMeta 英雄详情里取 boots.top（最多 3 双），
 * 生成紧凑的 data/boots.js；每个版本只抓一次，缓存到 _hd_update。
 *
 * 数据：Data: AramMeta (https://arammeta.com)
 */
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const CACHE = path.join(ROOT, "_hd_update");
const OUT = path.join(ROOT, "data", "boots.js");
const DATA_JS = path.join(ROOT, "data", "data.js");
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) HaidouHelper/1.0";
const CONCURRENCY = 4;

const log = (...a) => console.log(...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function readData() {
  const txt = fs.readFileSync(DATA_JS, "utf8");
  const i = txt.indexOf("window.HD_DATA=");
  return JSON.parse(txt.slice(i + "window.HD_DATA=".length).replace(/;?\s*$/, ""));
}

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
  const data = readData();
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
  fs.writeFileSync(
    OUT,
    "/* Data: AramMeta (https://arammeta.com) · 鞋子对比（每英雄最多 3 双） */\n" +
      "window.HD_BOOTS=" + JSON.stringify(payload) + ";\n",
    "utf8"
  );
  const pairs = Object.values(heroes).reduce((n, l) => n + l.length, 0);
  log("[鞋子] 完成：英雄 " + Object.keys(heroes).length + "，鞋子 " + pairs + " 条 → data/boots.js（" + (fs.statSync(OUT).size / 1024).toFixed(0) + " KB）");
})().catch((e) => {
  console.error("[鞋子] 失败（不影响数据更新）：" + (e && e.message));
  process.exit(0);
});
