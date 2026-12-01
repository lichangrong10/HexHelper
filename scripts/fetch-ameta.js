/**
 * HexHelper · AramMeta 数据脚本
 *
 * 数据：https://arammeta.com/api/champions/augment-stats.json（仅当前版本）
 * 用途：给海克斯排行提供 AramMeta 的 lift / 置信下限 / 样本数
 * 条款：展示处需标注 Data: AramMeta 并链接到 arammeta.com；不保存原始表，仅生成聚合后的精简数据。
 *
 * 用法：node scripts/fetch-ameta.js（由 update-data.js 自动调用）
 */
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const CACHE = path.join(ROOT, "_hd_update");
const OUT = path.join(ROOT, "data", "ameta.js");
const DATA_JS = path.join(ROOT, "data", "data.js");
const URL = "https://arammeta.com/api/champions/augment-stats.json";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) HaidouHelper/1.0";

const log = (...a) => console.log(...a);

function readPatch() {
  try {
    const txt = fs.readFileSync(DATA_JS, "utf8");
    const m = txt.match(/"patch"\s*:\s*"([^"]+)"/);
    return m ? m[1] : "unknown";
  } catch (_) {
    return "unknown";
  }
}

async function get(url, retries = 3) {
  let last;
  for (let i = 0; i < retries; i++) {
    try {
      const ac = new AbortController();
      const t = setTimeout(() => ac.abort(), 90000);
      const r = await fetch(url, { signal: ac.signal, headers: { "user-agent": UA } });
      clearTimeout(t);
      if (!r.ok) throw new Error("HTTP " + r.status);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) {
      last = e;
      await new Promise((res) => setTimeout(res, 500 * (i + 1)));
    }
  }
  throw last;
}

(async function main() {
  const patch = readPatch();
  fs.mkdirSync(CACHE, { recursive: true });
  const cacheFile = path.join(CACHE, `ameta-augment-stats-${patch}.json`);

  let raw;
  if (fs.existsSync(cacheFile)) {
    log("[AramMeta] 使用本版本缓存：" + path.basename(cacheFile));
    raw = fs.readFileSync(cacheFile);
  } else {
    log("[AramMeta] 下载当前版本聚合数据（约 9MB）...");
    raw = await get(URL);
    fs.writeFileSync(cacheFile, raw);
    log("[AramMeta] 下载完成：" + (raw.length / 1048576).toFixed(1) + " MB");
  }

  const src = JSON.parse(raw.toString("utf8"));
  const heroes = {};
  let pairs = 0;
  for (const [hid, groups] of Object.entries(src)) {
    const augs = {};
    for (const rar of ["kPrismatic", "kGold", "kSilver"]) {
      for (const e of groups[rar] || []) {
        if (!e || !e.id) continue;
        augs[e.id] = [
          Math.round((e.lift || 0) * 1000) / 10, // 提升，百分点
          Math.round((e.lcb || 0) * 1000) / 10,  // 置信下限
          Math.round((e.wr || 0) * 1000) / 10,   // 胜率
          e.g || 0,                              // 样本
        ];
        pairs++;
      }
    }
    if (Object.keys(augs).length) heroes[hid] = { augs };
  }

  const payload = {
    patch,
    updated: new Date().toISOString(),
    source: "AramMeta",
    heroes,
  };
  fs.writeFileSync(
    OUT,
    "/* Data: AramMeta (https://arammeta.com) · 仅当前版本 · 聚合后用于展示，不保存原始表 */\n" +
      "window.HD_AMETA=" + JSON.stringify(payload) + ";\n",
    "utf8"
  );

  log("[AramMeta] 完成：英雄 " + Object.keys(heroes).length + " 个，英雄×海克斯 " + pairs + " 条 → data/ameta.js（" + (fs.statSync(OUT).size / 1024).toFixed(0) + " KB）");
})().catch((e) => {
  console.error("[AramMeta] 失败（不影响数据更新）：" + (e && e.message));
  process.exit(0);
});
