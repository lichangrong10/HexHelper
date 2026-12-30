/**
 * HexHelper · 数据自检
 *
 * 在 update-data.js 最后运行，检查：
 *  - data/hexhelper.sqlite 是否可读
 *  - 每个英雄是否有出装流派、每套流派是否有核心装和海克斯样本
 *  - 海克斯 / 装备 / 技能图标是否齐全
 *  - 数据版本是否一致
 *
 * 有问题只提示，不阻断更新（退出码 0）；可作为日常检查手动运行。
 */
"use strict";

const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");

const ROOT = path.join(__dirname, "..");
const DB_PATH = path.join(ROOT, "data", "hexhelper.sqlite");
const log = (...a) => console.log(...a);

function countPng(dir) {
  if (!fs.existsSync(dir)) return 0;
  let n = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) n += countPng(path.join(dir, e.name));
    else if (e.name.endsWith(".png")) n++;
  }
  return n;
}

function parseJson(text, fallback) {
  if (!text) return fallback;
  try { return JSON.parse(text); } catch (_) { return fallback; }
}

function loadFromDb() {
  if (!fs.existsSync(DB_PATH)) throw new Error("缺少 data/hexhelper.sqlite");
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const kv = (key) => {
      const row = db.prepare("SELECT value FROM kv WHERE key = ?").get(key);
      return row ? JSON.parse(row.value) : null;
    };
    const meta = kv("meta");
    if (!meta) throw new Error("数据库缺少 meta");
    const heroes = db.prepare("SELECT payload FROM heroes ORDER BY rank ASC").all()
      .map((row) => JSON.parse(row.payload));
    const data = Object.assign({}, meta, { heroes });
    const builds = {};
    const skill = {};
    const ametaHeroes = {};
    const bootsHeroes = {};
    const heroSkills = {};
    for (const row of db.prepare("SELECT * FROM hero_guide").all()) {
      builds[row.hero_id] = parseJson(row.builds, []);
      if (row.skill_order) skill[row.hero_id] = row.skill_order;
      if (row.ameta) ametaHeroes[row.hero_id] = parseJson(row.ameta, null);
      if (row.boots) bootsHeroes[row.hero_id] = parseJson(row.boots, null);
      if (row.skills) heroSkills[row.hero_id] = parseJson(row.skills, null);
    }
    const ametaMeta = kv("ameta_meta");
    const bootsMeta = kv("boots_meta");
    return {
      data,
      builds,
      skill,
      ameta: ametaMeta ? Object.assign({}, ametaMeta, { heroes: ametaHeroes }) : null,
      bootsData: bootsMeta ? Object.assign({}, bootsMeta, { heroes: bootsHeroes }) : null,
      heroRolesData: kv("hero_roles"),
      announcements: kv("announcements"),
      augText: kv("aug_text"),
      heroSkills,
    };
  } finally {
    db.close();
  }
}

let problems = 0;
let warns = 0;
const issue = (msg) => { problems++; log("  [问题] " + msg); };
const warn = (msg) => { warns++; log("  [提示] " + msg); };

try {
  const loaded = loadFromDb();
  const data = loaded.data;
  const builds = loaded.builds;
  const skill = loaded.skill;
  const ameta = loaded.ameta;
  const bootsData = loaded.bootsData;
  const heroRolesData = loaded.heroRolesData;
  const announcements = loaded.announcements;
  const augText = loaded.augText;
  const heroSkills = loaded.heroSkills;

  if (!ameta) warn("数据库里没有 AramMeta 提升数据，提升列会为空");
  if (!bootsData) warn("数据库里没有鞋子对比，鞋子会回退到单双");
  if (!heroRolesData) warn("数据库里没有英雄定位数据，首页定位筛选会缺少英雄");
  if (!announcements) warn("数据库里没有更新公告，公告页会为空");
  if (!augText || !Object.keys(augText).length) warn("数据库里没有海克斯说明，浮层会为空");
  if (!heroSkills || !Object.keys(heroSkills).length) warn("数据库里没有技能说明，技能介绍会缺少说明");

  const heroIds = data.heroes.map((h) => String(h.i));
  log("[自检] 英雄 " + heroIds.length + "，海克斯 " + Object.keys(data.augs || {}).length + "，流派 " + Object.values(builds).reduce((n, l) => n + l.length, 0));

  let buildCount = 0, augPairs = 0, heroNoBuild = 0, bootCount = 0;
  for (const id of heroIds) {
    const list = builds[id] || [];
    if (!list.length) { heroNoBuild++; continue; }
    for (const b of list) {
      buildCount++;
      if (!b.core || b.core.length !== 3) warn("流派 " + id + ":" + b.key + " 核心装不是 3 件");
      if (!b.rec || !b.rec.length) warn("流派 " + id + ":" + b.key + " 缺少推荐装");
      if (!b.boots) warn("流派 " + id + ":" + b.key + " 缺少鞋子"); else bootCount++;
      if (!b.augments) { warn("流派 " + id + ":" + b.key + " 缺少海克斯样本"); continue; }
      for (const arr of Object.values(b.augments)) augPairs += arr.length;
      if (!skill[id]) warn("英雄 " + id + " 缺少技能加点");
    }
  }
  if (heroNoBuild) issue(heroNoBuild + " 个英雄没有出装流派");
  log("[自检] 流派 " + buildCount + "，流派×海克斯 " + augPairs + " 条，鞋子 " + bootCount + " 套");

  const icons = path.join(ROOT, "icons");
  const augDir = path.join(icons, "augments");
  const itemDir = path.join(icons, "items");
  const augFiles = new Set(fs.existsSync(augDir) ? fs.readdirSync(augDir).filter((f) => f.endsWith(".png")).map((f) => f.replace(".png", "")) : []);
  let missAug = 0;
  for (const id of Object.keys(data.augs || {})) if (!augFiles.has(String(id))) missAug++;
  if (missAug) warn(missAug + " 个海克斯缺少本地图标（会回退通用/文字图）");

  const itemFiles = new Set(fs.existsSync(itemDir) ? fs.readdirSync(itemDir).filter((f) => f.endsWith(".png")).map((f) => f.replace(".png", "")) : []);
  let missItem = 0;
  for (const list of Object.values(builds)) for (const b of list) for (const pair of [].concat(b.core || [], b.starter || [], b.rec || [])) {
    if (pair && pair[0] && !itemFiles.has(String(pair[0]))) missItem++;
  }
  if (missItem) warn(missItem + " 件装备缺少本地图标");

  let coreRows = 0, missCore = 0;
  for (const h of data.heroes) for (const row of (Array.isArray(h.core) ? h.core : [])) {
    coreRows++;
    const ids = String(row[0] || "").split(",").filter(Boolean);
    if (ids.length !== 3 || ids.some((id) => !(data.items || {})[id] || !itemFiles.has(String(id)))) missCore++;
  }
  log("[自检] 备选核心三件套 " + coreRows + " 条" + (missCore ? "，异常 " + missCore + " 条" : ""));
  if (missCore) warn(missCore + " 条备选核心三件套缺少装备信息或图标");

  let missSkill = 0;
  for (const id of heroIds) for (const slot of ["q", "w", "e", "r"]) {
    if (!fs.existsSync(path.join(icons, "skills", String(id), slot + ".png"))) missSkill++;
  }
  if (missSkill) warn(missSkill + " 个技能图标缺失");
  let missPassive = 0;
  for (const id of heroIds) {
    if (!fs.existsSync(path.join(icons, "skills", String(id), "passive.png"))) missPassive++;
  }
  if (missPassive) warn(missPassive + " 个被动图标缺失");

  log("[自检] 图标：海克斯 " + augFiles.size + "，装备 " + itemFiles.size + "，技能 " + countPng(path.join(icons, "skills")));

  if (ameta) {
    if (ameta.patch && data.patch && ameta.patch !== data.patch) warn("AramMeta 版本 " + ameta.patch + " 与数据版本 " + data.patch + " 不一致");
    const amHeroes = Object.keys(ameta.heroes || {}).length;
    let amPairs = 0;
    for (const h of Object.values(ameta.heroes || {})) amPairs += Object.keys((h && h.augs) || {}).length;
    log("[自检] AramMeta 英雄 " + amHeroes + "，英雄×海克斯 " + amPairs + " 条");
    if (amHeroes < heroIds.length * 0.9) warn("AramMeta 英雄覆盖不足");
  }

  if (bootsData) {
    const bootHeroes = Object.keys(bootsData.heroes || {}).length;
    let bootPairs = 0;
    for (const l of Object.values(bootsData.heroes || {})) bootPairs += (l || []).length;
    log("[自检] 鞋子对比英雄 " + bootHeroes + "，鞋子 " + bootPairs + " 条");
    if (bootHeroes < heroIds.length * 0.9) warn("鞋子对比英雄覆盖不足");
  }

  if (heroRolesData) {
    const heroRoles = heroRolesData.heroRoles || {};
    const roleHeroes = Object.keys(heroRoles).length;
    const roleTags = new Set(Object.values(heroRoles).flat().filter(Boolean));
    log("[自检] 英雄定位 " + roleHeroes + " 个，标签 " + [...roleTags].join("/"));
    if (roleHeroes < heroIds.length * 0.9) warn("英雄定位覆盖不足");
    if (roleTags.size < 6) warn("英雄定位标签覆盖不足");
  }

  if (announcements) {
    const annEntries = Array.isArray(announcements.entries) ? announcements.entries : [];
    const annBalance = Array.isArray(announcements.balance) ? announcements.balance : [];
    log("[自检] 更新公告 " + annEntries.length + " 期，平衡改动 " + annBalance.length + " 条");
    if (!annEntries.length) warn("更新公告没有任何数据更新记录");
    else if (data.patch && annEntries[0].patch && String(annEntries[0].patch) !== String(data.patch)) warn("更新公告最新期 " + annEntries[0].patch + " 与数据版本 " + data.patch + " 不一致");
  }

  if (augText) {
    let descMissing = 0;
    for (const id of Object.keys(data.augs || {})) if (!augText[id]) descMissing++;
    log("[自检] 海克斯说明 " + Object.keys(augText).length + " 条" + (descMissing ? "，缺少 " + descMissing + " 条" : ""));
    if (descMissing) warn(descMissing + " 个海克斯缺少说明");
  }

  if (heroSkills) {
    const skillCount = Object.keys(heroSkills).length;
    log("[自检] 技能说明 " + skillCount + " 个英雄");
    if (skillCount < heroIds.length * 0.9) warn("技能说明英雄覆盖不足");
  }

  if (!problems && !warns) log("[自检] 全部通过");
  else log("[自检] 完成：" + problems + " 个问题，" + warns + " 个提示");
} catch (e) {
  issue("自检失败：" + (e && e.message));
}

process.exit(0);
