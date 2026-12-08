/**
 * HexHelper · 命运之武器推荐（AramMeta）
 *
 * 取 AramMeta tier-list 里每个英雄的 destinyItem：
 * 第一件传说装备（命运之武器）推荐的主选 / 备选装备及 lift。
 * 每版本只拉一次 tier-list（约 1MB）。
 */
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const CACHE = path.join(ROOT, "_hd_update");
const OUT = path.join(ROOT, "data", "destiny.js");
const DATA_JS = path.join(ROOT, "data", "data.js");
const URL = "https://arammeta.com/api/tier-list.json";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) HaidouHelper/1.0";
const log = (...a) => console.log(...a);

// 人工指定替换命运之武器里的推荐装备（保持原推荐的 lift 数据）
const ITEM_OVERRIDES = new Map([
  [6333, { id: 6695, name: "巨蛇之牙" }],
  [3089, { id: 4645, name: "影焰" }],
  [3085, { id: 3032, name: "育恩塔尔荒野箭" }],
]);

function applyItemOverrides(heroes, roles) {
  const swap = (id, name) => {
    const next = ITEM_OVERRIDES.get(Number(id));
    return next ? [next.id, next.name] : [id, name];
  };
  for (const row of Object.values(heroes || {})) {
    if (!Array.isArray(row)) continue;
    [row[0], row[1]] = swap(row[0], row[1]);
    if (row[3]) [row[3], row[4]] = swap(row[3], row[4]);
  }
  for (const role of Object.values(roles || {})) {
    for (const item of role.items || []) {
      [item.id, item.name] = swap(item.id, item.name);
    }
  }
}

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
  const data = readData();
  const patch = data.patch || "unknown";
  const itemName = data.items || {};
  fs.mkdirSync(CACHE, { recursive: true });
  const cacheFile = path.join(CACHE, `destiny-${patch}.json`);

  let j;
  if (fs.existsSync(cacheFile)) {
    log("[命运] 使用本版本缓存：" + path.basename(cacheFile));
    j = JSON.parse(fs.readFileSync(cacheFile, "utf8"));
  } else {
    log("[命运] 下载 tier-list（约 1MB）...");
    j = await get(URL);
    fs.writeFileSync(cacheFile, JSON.stringify(j), "utf8");
  }

  const heroes = {};
  const heroRoles = {};
  const roleMap = {};
  // 战士和刺客合并为“战刺”
  const GROUP = { Fighter: "Warrior", Assassin: "Warrior", Mage: "Mage", Marksman: "Marksman", Tank: "Tank", Support: "Support" };
  const GROUP_LABEL = { Warrior: "战刺", Mage: "法师", Marksman: "射手", Tank: "坦克", Support: "辅助" };
  const GROUP_TAGS = { Warrior: ["Fighter", "Assassin"], Mage: ["Mage"], Marksman: ["Marksman"], Tank: ["Tank"], Support: ["Support"] };
  // 装备表里的 r = 适用定位，s = 流派；刺客/射手/战士排除 ap_ 法系装
  const ALLOW = {
    Fighter: ["Fighter", "Tank"],
    Mage: ["Mage"],
    Marksman: ["Marksman"],
    Tank: ["Tank"],
    Support: ["Support", "Tank"],
    Assassin: ["Fighter", "Marksman"],
  };
  const itemLut = j.itemLut || {};
  const roleAllows = (tag, info) => {
    if (!info || !ALLOW[tag].includes(info.r)) return false;
    if (["Assassin", "Marksman", "Fighter"].includes(tag) && String(info.s || "").startsWith("ap_")) return false;
    // 刺客/射手不显示高血量肉装（例如霸王血铠）
    const hp = Number(((info.dz || "").match(/(\d+)\s*生命/) || [])[1] || 0);
    if ((tag === "Assassin" || tag === "Marksman") && hp >= 400) return false;
    return true;
  };
  for (const [id, c] of Object.entries(j.champs || {})) {
    if (Array.isArray(c.tags) && c.tags.length) heroRoles[id] = c.tags;
    const d = c.destinyItem;
    if (!d || !d.id) continue;
    const alt = d.alt && d.alt.id ? d.alt : null;
    heroes[id] = [
      Number(d.id),
      itemName[d.id] || ("装备#" + d.id),
      Math.round((d.lift || 0) * 1000) / 10,
      alt ? Number(alt.id) : 0,
      alt ? (itemName[alt.id] || ("装备#" + alt.id)) : "",
      alt ? Math.round((alt.lift || 0) * 1000) / 10 : 0,
    ];
    const info = itemLut[d.id];
    const groups = new Set();
    for (const tag of (Array.isArray(c.tags) ? c.tags : [])) {
      const g = GROUP[tag];
      if (!g) continue;
      if (GROUP_TAGS[g].some((t) => roleAllows(t, info))) groups.add(g);
    }
    for (const g of groups) {
      const bucket = roleMap[g] || (roleMap[g] = { label: GROUP_LABEL[g], heroes: 0, items: new Map() });
      bucket.heroes++;
      const rec = bucket.items.get(d.id) || { id: d.id, name: itemName[d.id] || ("装备#" + d.id), count: 0, liftSum: 0 };
      rec.count++;
      rec.liftSum += d.lift || 0;
      bucket.items.set(d.id, rec);
    }
  }

  const roles = {};
  for (const [tag, b] of Object.entries(roleMap)) {
    roles[tag] = {
      label: b.label,
      heroes: b.heroes,
      items: [...b.items.values()]
        .map((x) => ({ id: x.id, name: x.name, count: x.count, avgLift: Math.round((x.liftSum / x.count) * 1000) / 10 }))
        .sort((a, b) => b.count - a.count || b.avgLift - a.avgLift)
        .slice(0, 2),
    };
  }

  const payload = { patch, updated: new Date().toISOString(), source: "AramMeta", heroes, roles, heroRoles };
  applyItemOverrides(payload.heroes, payload.roles);
  fs.writeFileSync(
    OUT,
    "/* Data: AramMeta (https://arammeta.com) · 命运之武器推荐 */\n" +
      "window.HD_DESTINY=" + JSON.stringify(payload) + ";\n",
    "utf8"
  );
  log("[命运] 完成：英雄 " + Object.keys(heroes).length + " → data/destiny.js（" + (fs.statSync(OUT).size / 1024).toFixed(0) + " KB）");
})().catch((e) => {
  console.error("[命运] 失败（不影响数据更新）：" + (e && e.message));
  process.exit(0);
});
