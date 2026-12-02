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

async function getBuffer(url) {
  const signal = (typeof AbortSignal !== "undefined" && AbortSignal.timeout) ? AbortSignal.timeout(30000) : undefined;
  const r = await fetch(url, { headers: { "User-Agent": "HexHelper/1.0" }, signal });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return Buffer.from(await r.arrayBuffer());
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
    .replace(/%i:[^%]+%/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const PASSIVE_ONLY = new Set(["17:E", "67:W"]);
const ACTIVE_MARK = /主动(?:效果|部分)?[：:]?|施放时|激活时|再次施放|开启时|使用时|释放时/;
const REF_RE = /[（(][^）)]*[）)]/g;

function skillParts(desc, id, slot) {
  const text = clean(desc);
  if (!text) return [{ label: "", text: "" }];
  const sentences = text.split(/(?<=[。！？；])\s*/).filter(Boolean);
  const detect = text.replace(REF_RE, "");
  const hasPassive = /被动/.test(detect);
  const hasActive = /主动/.test(detect);
  let parts;
  if (hasPassive) {
    const activeAt = sentences.findIndex((s, i) => i > 0 && ACTIVE_MARK.test(s.replace(REF_RE, "")));
    if (activeAt > 0) {
      parts = [
        { label: "被动", text: sentences.slice(0, activeAt).join(" ") },
        { label: "主动", text: sentences.slice(activeAt).join(" ") },
      ];
    } else {
      parts = [{ label: "被动", text }];
    }
  } else if (hasActive) {
    parts = [{ label: "主动", text }];
  } else if (PASSIVE_ONLY.has(id + ":" + slot)) {
    parts = [{ label: "被动", text }];
  } else {
    parts = [{ label: "", text }];
  }
  return parts
    .map((p) => {
      let value = p.text;
      if (p.label) {
        value = value
          .replace(/(?:被动|主动)(?:效果|部分)?/g, "")
          .replace(/^部分[：:]?\s*/, "")
          .replace(/^(?:施放时|激活时|再次施放时|开启时|使用时|释放时)[，,]?\s*/, "");
      }
      return {
        label: p.label,
        text: value.replace(/^[：:，,。；\s]+/, "").replace(/\s+/g, " ").trim(),
      };
    })
    .filter((p) => p.text);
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
  const passiveTasks = [];
  let mapped = 0;
  for (const c of Object.values((full && full.data) || {})) {
    const id = c && c.key != null ? String(c.key) : "";
    if (!id || !ids.has(id)) continue;
    mapped++;
    const spells = (c.spells || []).slice(0, 4).map((s, i) => ({
      slot: SLOTS[i] || String(i + 1),
      name: clean(s.name),
      desc: clean(s.description),
      parts: skillParts(s.description, id, SLOTS[i] || String(i + 1)),
    }));
    out[id] = {
      passive: c.passive ? { name: clean(c.passive.name), desc: clean(c.passive.description) } : null,
      spells,
    };
    const iconFile = c.passive && c.passive.image && c.passive.image.full;
    if (iconFile) {
      const dest = path.join(ROOT, "icons", "skills", id, "passive.png");
      if (!fs.existsSync(dest)) {
        passiveTasks.push({
          id,
          dest,
          src: "https://ddragon.leagueoflegends.com/cdn/" + version + "/img/passive/" + iconFile,
        });
      }
    }
  }

  let got = 0;
  for (let i = 0; i < passiveTasks.length; i += 8) {
    await Promise.all(passiveTasks.slice(i, i + 8).map(async (task) => {
      try {
        fs.mkdirSync(path.dirname(task.dest), { recursive: true });
        fs.writeFileSync(task.dest, await getBuffer(task.src));
        got++;
      } catch (e) {
        log("被动图标失败 " + task.id + "：" + (e && e.message ? e.message : e));
      }
    }));
  }
  if (passiveTasks.length) log("被动图标：新增 " + got + " / " + passiveTasks.length);

  const text = "/* 自动生成，请勿手改。技能说明：Data Dragon " + version + "（zh_CN） */\n" +
    "window.HD_SKILLS=" + JSON.stringify(out) + ";\n";
  fs.writeFileSync(OUT, text, "utf8");
  log("写入 " + mapped + " 个英雄 → data/hero-skills.js（" + (fs.statSync(OUT).size / 1024).toFixed(0) + " KB）");
})().catch((e) => {
  log("更新失败（不影响数据）：" + (e && e.message ? e.message : e));
});
