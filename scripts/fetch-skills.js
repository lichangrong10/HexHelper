/**
 * HexHelper · 英雄技能说明
 *
 * 数据来源：Data Dragon 中文 championFull.json
 * 产物：data/hero-skills.js（window.HD_SKILLS）
 * 由 update-data.js 自动调用；失败不影响数据更新。
 */
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const DATA_JS = path.join(ROOT, "data", "data.js");
const OUT = path.join(ROOT, "data", "hero-skills.js");
const CACHE = path.join(ROOT, "_hd_update");
const SLOTS = ["Q", "W", "E", "R"];

function log(...args) { console.log("[技能]", ...args); }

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

async function getJson(url) {
  const signal = (typeof AbortSignal !== "undefined" && AbortSignal.timeout) ? AbortSignal.timeout(30000) : undefined;
  const r = await fetch(url, { headers: { "User-Agent": "HexHelper/1.0", "Accept": "application/json" }, signal });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}

function clean(s) {
  return String(s || "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\{\{[^}]+\}\}/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function coreText(s, max = 130) {
  const text = clean(s);
  if (!text) return "";
  const sentences = text.split(/(?<=[。！？；])\s*/).filter(Boolean);
  if (!sentences.length) return "";
  const score = (sentence) => {
    let n = 0;
    if (/(叠|层|击飞|眩晕|减速|沉默|魅惑|恐惧|护盾|治疗|位移|突进|闪烁|强化|重置|标记|免疫|不可选中|真实伤害)/.test(sentence)) n += 3;
    if (/\d/.test(sentence)) n += 1;
    if (/伤害|控制/.test(sentence)) n += 1;
    return n;
  };
  const first = sentences[0];
  const extra = sentences.slice(1).sort((a, b) => score(b) - score(a))[0];
  let out = first;
  if (extra && score(extra) >= 3 && (out + extra).length <= max - 1) out += " " + extra;
  out = out.replace(/。 /g, "；").trim();
  if (out.length > max) out = out.slice(0, max - 1) + "…";
  return out;
}

(async () => {
  const data = readWindowVar(DATA_JS, "window.HD_DATA");
  if (!data) { log("没有读到 data/data.js，跳过"); return; }
  const ids = new Set((data.heroes || []).map((h) => String(h.i)));

  const versions = await getJson("https://ddragon.leagueoflegends.com/api/versions.json");
  const version = Array.isArray(versions) && versions[0] ? versions[0] : "16.23.1";
  fs.mkdirSync(CACHE, { recursive: true });
  const cacheFile = path.join(CACHE, "skills-" + version + ".json");
  let full;
  if (fs.existsSync(cacheFile)) {
    full = JSON.parse(fs.readFileSync(cacheFile, "utf8"));
    log("使用缓存 " + path.basename(cacheFile));
  } else {
    log("下载 Data Dragon " + version + " 中文技能数据 ...");
    full = await getJson("https://ddragon.leagueoflegends.com/cdn/" + version + "/data/zh_CN/championFull.json");
    fs.writeFileSync(cacheFile, JSON.stringify(full), "utf8");
  }

  const out = {};
  let mapped = 0;
  for (const c of Object.values((full && full.data) || {})) {
    const id = c && c.key != null ? String(c.key) : "";
    if (!id || !ids.has(id)) continue;
    mapped++;
    const spells = (c.spells || []).slice(0, 4).map((s, i) => ({
      slot: SLOTS[i] || String(i + 1),
      name: clean(s.name),
      desc: coreText(s.description, 110),
    }));
    out[id] = {
      passive: c.passive ? { name: clean(c.passive.name), desc: coreText(c.passive.description, 90) } : null,
      spells,
    };
  }

  const text = "/* 自动生成，请勿手改。技能说明：Data Dragon " + version + "（zh_CN） */\n" +
    "window.HD_SKILLS=" + JSON.stringify(out) + ";\n";
  fs.writeFileSync(OUT, text, "utf8");
  log("写入 " + mapped + " 个英雄 → data/hero-skills.js（" + (fs.statSync(OUT).size / 1024).toFixed(0) + " KB）");
})().catch((e) => {
  log("更新失败（不影响数据）：" + (e && e.message ? e.message : e));
});
