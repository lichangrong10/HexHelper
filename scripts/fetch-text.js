/**
 * HexHelper · 海克斯说明抓取
 * 来源：aramgg 的海克斯列表页（title 属性里带完整说明）
 * 产物：data/augment-text.js（window.HD_AUG_TEXT = {id: "说明"}）
 *
 * 用法：node scripts/fetch-text.js（一般由 update-data.js 自动调用）
 */
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const CACHE = path.join(ROOT, "_hd_update");
const HTML_FILE = path.join(CACHE, "augments.html");
const OUT = path.join(ROOT, "data", "augment-text.js");
const URL = "https://aramgg.com/zh-CN/augments/";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) HaidouHelper/1.0";
const CACHE_DAYS = 7;
// aramgg 列表页缺少这 4 条说明，从 ARAMKit 公开页面补充（仅作展示补充，版权归 Riot Games）
const FALLBACK = {
  "3170": "强化版技能获得所选技能20技能急速、10%额外伤害、以及10%治疗和护盾效果。",
  "3171": "强化版技能获得所选技能20技能急速、10%额外伤害、以及10%治疗和护盾效果。",
  "3172": "强化版技能获得所选技能20技能急速、10%额外伤害、以及10%治疗和护盾效果。",
  "3173": "强化版技能获得所选技能20技能急速、10%额外伤害、以及10%治疗和护盾效果。",
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function log(...a) { console.log(...a); }

async function fetchHtml() {
  const fresh = fs.existsSync(HTML_FILE) && Date.now() - fs.statSync(HTML_FILE).mtimeMs < CACHE_DAYS * 86400000;
  if (fresh) {
    log("  使用 7 天内的缓存页面");
    return fs.readFileSync(HTML_FILE, "utf8");
  }
  log("  下载海克斯列表页 ...");
  for (let i = 0; i < 3; i++) {
    try {
      const ac = new AbortController();
      const t = setTimeout(() => ac.abort(), 30000);
      const r = await fetch(URL, { signal: ac.signal, headers: { "user-agent": UA } });
      clearTimeout(t);
      if (!r.ok) throw new Error("HTTP " + r.status);
      const html = await r.text();
      fs.mkdirSync(CACHE, { recursive: true });
      fs.writeFileSync(HTML_FILE, html, "utf8");
      return html;
    } catch (e) {
      if (i === 2) throw e;
      await sleep(800);
    }
  }
}

function clean(s) {
  return String(s || "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&mdash;/g, "—")
    .replace(/&hellip;/g, "…")
    .replace(/\s+/g, " ")
    .trim();
}

(async function main() {
  try {
    const html = await fetchHtml();
    const re = /\/zh-CN\/augments\/(\d+)"[^>]*?title="([^"]*)"/g;
    const map = {};
    let m;
    while ((m = re.exec(html))) {
      const id = m[1];
      const text = clean(m[2]);
      if (text) map[id] = text;
    }
    for (const [id, text] of Object.entries(FALLBACK)) if (!map[id]) map[id] = text;
    const ids = Object.keys(map).sort((a, b) => Number(a) - Number(b));
    if (ids.length < 100) throw new Error("只解析到 " + ids.length + " 条说明");
    const body = JSON.stringify(Object.fromEntries(ids.map((id) => [id, map[id]])));
    fs.writeFileSync(
      OUT,
      "/* 自动生成，请勿手改。来源：aramgg 海克斯列表页（游戏内说明）；4 条缺失说明补充自 ARAMKit；仅个人参考 */\n" +
        "window.HD_AUG_TEXT=" + body + ";\n",
      "utf8"
    );
    log("完成：海克斯说明 " + ids.length + " 条 → " + OUT + "（" + (fs.statSync(OUT).size / 1024).toFixed(0) + " KB）");
  } catch (e) {
    console.error("[说明] 失败：" + e.message + "（不影响其他功能）");
    process.exit(0);
  }
})();
