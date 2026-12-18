/**
 * HexHelper · 数据自检
 *
 * 在 update-data.js 最后运行，检查：
 *  - data/data.js / data/builds.js / data/ameta.js 是否可读
 *  - 每个英雄是否有出装流派、每套流派是否有核心装和海克斯样本
 *  - 海克斯 / 装备 / 技能图标是否齐全
 *  - 数据版本是否一致
 *
 * 有问题只提示，不阻断更新（退出码 0）；可作为日常检查手动运行。
 */
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const log = (...a) => console.log(...a);

function readJs(file, globalName) {
  const txt = fs.readFileSync(file, "utf8");
  const mark = "window." + globalName + "=";
  const i = txt.indexOf(mark);
  if (i < 0) throw new Error(path.basename(file) + " 缺少 " + mark);
  const start = i + mark.length;
  const end = txt.indexOf(";\n", start);
  return JSON.parse(txt.slice(start, end < 0 ? txt.length : end));
}

function countPng(dir) {
  if (!fs.existsSync(dir)) return 0;
  let n = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) n += countPng(path.join(dir, e.name));
    else if (e.name.endsWith(".png")) n++;
  }
  return n;
}

let problems = 0;
let warns = 0;
const issue = (msg) => { problems++; log("  [问题] " + msg); };
const warn = (msg) => { warns++; log("  [提示] " + msg); };

try {
  const data = readJs(path.join(ROOT, "data", "data.js"), "HD_DATA");
  const builds = readJs(path.join(ROOT, "data", "builds.js"), "HD_BUILDS");
  const skill = readJs(path.join(ROOT, "data", "builds.js"), "HD_SKILL");
  let ameta = null;
  try { ameta = readJs(path.join(ROOT, "data", "ameta.js"), "HD_AMETA"); } catch (_) { warn("data/ameta.js 不存在或无法解析，提升列会为空"); }
  let bootsData = null;
  try { bootsData = readJs(path.join(ROOT, "data", "boots.js"), "HD_BOOTS"); } catch (_) { warn("data/boots.js 不存在或无法解析，鞋子对比会回退到单双"); }
  let destinyData = null;
  try { destinyData = readJs(path.join(ROOT, "data", "destiny.js"), "HD_DESTINY"); } catch (_) { warn("data/destiny.js 不存在或无法解析，命运之武器会隐藏"); }
  let announcements = null;
  try { announcements = readJs(path.join(ROOT, "data", "announcements.js"), "HD_ANNOUNCEMENTS"); } catch (_) { warn("data/announcements.js 不存在或无法解析，更新公告页会为空"); }
  let augText = null;
  try { augText = readJs(path.join(ROOT, "data", "augment-text.js"), "HD_AUG_TEXT"); } catch (_) { warn("data/augment-text.js 不存在或无法解析，海克斯说明浮层会为空"); }
  let heroSkills = null;
  try { heroSkills = readJs(path.join(ROOT, "data", "hero-skills.js"), "HD_SKILLS"); } catch (_) { warn("data/hero-skills.js 不存在或无法解析，技能介绍会缺少技能说明"); }

  const heroIds = data.heroes.map((h) => String(h.i));
  log("[自检] 英雄 " + heroIds.length + "，海克斯 " + Object.keys(data.augs).length + "，流派 " + Object.values(builds).reduce((n, l) => n + l.length, 0));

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

  // 图标
  const icons = path.join(ROOT, "icons");
  const augDir = path.join(icons, "augments");
  const itemDir = path.join(icons, "items");
  const augFiles = new Set(fs.existsSync(augDir) ? fs.readdirSync(augDir).filter((f) => f.endsWith(".png")).map((f) => f.replace(".png", "")) : []);
  let missAug = 0;
  for (const id of Object.keys(data.augs)) if (!augFiles.has(String(id))) missAug++;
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
    if (ids.length !== 3 || ids.some((id) => !data.items[id] || !itemFiles.has(String(id)))) missCore++;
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

  // 版本
  if (ameta) {
    if (ameta.patch && data.patch && ameta.patch !== data.patch) warn("AramMeta 版本 " + ameta.patch + " 与数据版本 " + data.patch + " 不一致");
    const amHeroes = Object.keys(ameta.heroes || {}).length;
    let amPairs = 0;
    for (const h of Object.values(ameta.heroes || {})) amPairs += Object.keys(h.augs || {}).length;
    log("[自检] AramMeta 英雄 " + amHeroes + "，英雄×海克斯 " + amPairs + " 条");
    if (amHeroes < heroIds.length * 0.9) warn("AramMeta 英雄覆盖不足");
  }

  if (bootsData) {
    const bootHeroes = Object.keys(bootsData.heroes || {}).length;
    let bootPairs = 0;
    for (const l of Object.values(bootsData.heroes || {})) bootPairs += l.length;
    log("[自检] 鞋子对比英雄 " + bootHeroes + "，鞋子 " + bootPairs + " 条");
    if (bootHeroes < heroIds.length * 0.9) warn("鞋子对比英雄覆盖不足");
  }

  if (destinyData) {
    const destHeroes = Object.keys(destinyData.heroes || {}).length;
    const destRoles = Object.keys(destinyData.roles || {}).length;
    log("[自检] 命运之武器英雄 " + destHeroes + " 个，定位 " + destRoles + " 组");
    if (destHeroes < heroIds.length * 0.9) warn("命运之武器英雄覆盖不足");
    if (destRoles < 5) warn("命运之武器定位覆盖不足");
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
    for (const id of Object.keys(data.augs)) if (!augText[id]) descMissing++;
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
