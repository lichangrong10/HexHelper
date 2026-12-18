/**
 * HexHelper · 数据自动更新脚本
 * 数据来源：https://github.com/czgreat/aramhex-data （CC BY-NC 4.0，非官方统计）
 * 用法：双击「更新数据.bat」，或命令行 node scripts/update-data.js
 *
 * 流程：下载仓库压缩包 → 解压 → 读取最新版本 JSON → 生成 data/data.js 和 data/announcements.js → 抓取平衡改动
 * 说明：压缩包/解压结果会缓存 3 天，重复运行不会反复下载。
 */
"use strict";

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const IS_WIN = process.platform === "win32";
const CURL = IS_WIN ? "curl.exe" : "curl";
const UNZIP = IS_WIN ? "tar.exe" : "unzip";

const ROOT = path.join(__dirname, "..");
const SCRIPT_DIR = __dirname;
const CACHE = path.join(ROOT, "_hd_update");
const ZIP = path.join(CACHE, "aramhex-data.zip");
const REPO = path.join(CACHE, "repo");
const OUT = path.join(ROOT, "data", "data.js");
const ZIP_URL = "https://codeload.github.com/czgreat/aramhex-data/zip/refs/heads/main";
const CACHE_DAYS = 3;
const MIN_AUG_GAMES = 100; // 低于这个场次的海克斯直接丢弃（避免 1 场 100% 的噪音）

function log(...args) { console.log(...args); }
function fail(msg) { console.error("\n[失败] " + msg); process.exit(1); }

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function readWindowVar(file, varName) {
  try {
    if (!fs.existsSync(file)) return null;
    const text = fs.readFileSync(file, "utf8");
    const at = text.indexOf(varName + "=");
    if (at < 0) return null;
    const start = at + varName.length + 1;
    const end = text.lastIndexOf(";");
    return JSON.parse(text.slice(start, end).trim());
  } catch (_) {
    return null;
  }
}

function findRepoDir() {
  if (!fs.existsSync(REPO)) return null;
  for (const name of fs.readdirSync(REPO)) {
    const p = path.join(REPO, name);
    if (fs.statSync(p).isDirectory() && fs.existsSync(path.join(p, "latest.json"))) return p;
  }
  return null;
}

function isFresh(file) {
  try {
    return Date.now() - fs.statSync(file).mtimeMs < CACHE_DAYS * 86400000;
  } catch (_) {
    return false;
  }
}

function download() {
  fs.mkdirSync(CACHE, { recursive: true });
  if (fs.existsSync(ZIP) && isFresh(ZIP)) {
    log("[1/4] 使用 3 天内的本地压缩包（如需强制更新，删掉 _hd_update\\aramhex-data.zip 再运行）");
    return;
  }
  log("[1/4] 正在下载数据仓库（约 22MB，网络慢的话要等 1~3 分钟）...");
  try {
    execFileSync(CURL, [
      "-L", "--fail", "--retry", "2", "--connect-timeout", "20",
      "--progress-bar", "-o", ZIP, ZIP_URL,
    ], { stdio: "inherit" });
  } catch (e) {
    fail("下载失败。请检查网络后重试；如果 GitHub 一直连不上，可以每周从 aramhex.com 手动下载数据仓库压缩包放到 _hd_update 目录再运行。");
  }
  if (!fs.existsSync(ZIP) || fs.statSync(ZIP).size < 1024 * 1024) {
    fail("下载到的文件不完整。");
  }
}

function extract() {
  log("[2/4] 解压中...");
  fs.rmSync(REPO, { recursive: true, force: true });
  fs.mkdirSync(REPO, { recursive: true });
  try {
    if (IS_WIN) execFileSync(UNZIP, ["-xf", ZIP, "-C", REPO], { stdio: "ignore" });
    else execFileSync(UNZIP, ["-q", "-o", ZIP, "-d", REPO], { stdio: "ignore" });
  } catch (e) {
    fail("解压失败（Windows 需要 tar.exe，Linux/macOS 需要 unzip）。");
  }
  const dir = findRepoDir();
  if (!dir) fail("解压后找不到 latest.json，压缩包可能已损坏。");
  return dir;
}

function rarityLabel(r) {
  if (r === "prismatic") return "prismatic";
  if (r === "gold") return "gold";
  if (r === "silver") return "silver";
  return "";
}

function tierOf(rank, total) {
  const p = rank / total;
  if (p <= 0.10) return "T1";
  if (p <= 0.35) return "T2";
  if (p <= 0.65) return "T3";
  if (p <= 0.90) return "T4";
  return "T5";
}

(function main() {
  let repoDir = findRepoDir();
  if (!(repoDir && isFresh(path.join(repoDir, "latest.json")))) {
    download();
    repoDir = extract();
  } else {
    log("[1/4] 使用 3 天内已解压的仓库");
    log("[2/4] 跳过解压");
  }

  log("[3/4] 读取并转换数据...");
  const latest = readJson(path.join(repoDir, "latest.json"));
  const patchDir = path.join(repoDir, latest.path);
  const heroesRaw = readJson(path.join(patchDir, "heroes.json"));
  const heroAugRaw = readJson(path.join(patchDir, "hero_augments.json"));
  const augMeta = readJson(path.join(patchDir, "augments.json"));
  const heroSpellsRaw = readJson(path.join(patchDir, "hero_spells.json"));
  const coreBuildsRaw = readJson(path.join(patchDir, "core_builds.json"));
  const itemMetaRaw = readJson(path.join(patchDir, "item_metadata.json"));
  let patchMeta = null;
  try { patchMeta = readJson(path.join(patchDir, "meta.json")); } catch (_) {}

  const heroIds = Object.keys(heroesRaw);
  const total = heroIds.length;

  const augs = {};
  for (const [id, m] of Object.entries(augMeta)) {
    augs[id] = [m.name || ("海克斯#" + id), rarityLabel(m.rarity)];
  }

  const items = {};
  for (const [id, m] of Object.entries(itemMetaRaw)) {
    if (m && m.name) items[id] = m.name;
  }

  // 召唤师技能名字：优先用 fetch-icons 生成的官方中文名，兜底用固定表
  let spells = { 1: "净化", 3: "虚弱", 4: "闪现", 6: "幽灵疾步", 7: "治疗术", 12: "传送", 13: "清晰术", 14: "点燃", 21: "屏障", 30: "护驾", 31: "魄罗投掷", 32: "标记" };
  try {
    const sp = JSON.parse(fs.readFileSync(path.join(ROOT, "icons", "spells.json"), "utf8"));
    if (sp && Object.keys(sp).length) spells = sp;
  } catch (_) {}

  const heroes = heroIds
    .map((id) => {
      const h = heroesRaw[id] || {};
      const own = {};
      for (const [aid, v] of Object.entries(heroAugRaw[id] || {})) {
        if (!v || v.games < MIN_AUG_GAMES) continue;
        own[aid] = [Number(aid), v.games, Math.round(v.win_rate * 10000) / 100];
      }
      const list = Object.values(own).sort((a, b) => b[1] - a[1]);

      const sp = Object.entries(heroSpellsRaw[id] || {})
        .filter(([, v]) => v && v.games >= 100)
        .map(([k, v]) => {
          const [a, b] = k.split("+");
          return [Number(a), Number(b), v.games, Math.round(v.win_rate * 10000) / 100];
        })
        .sort((a, b) => b[2] - a[2])
        .slice(0, 6);

      const core = (coreBuildsRaw[id] || [])
        .filter((b) => b && Array.isArray(b.items) && b.items.length === 3)
        .sort((a, b) => b.pick - a.pick)
        .slice(0, 4)
        .map((b) => [b.items.join(","), b.games, Math.round(b.pick * 10000) / 100, Math.round(b.win * 10000) / 100]);

      return {
        i: Number(id),
        n: (h.title ? h.title + " " : "") + (h.name || "?"),
        s: h.name || "?",
        w: Math.round(h.win_rate * 10000) / 100,
        p: Math.round(h.pick_rate * 10000) / 10, // 出场率（% 每局，×10 后留 1 位）
        g: h.games || 0,
        r: h.rank || 999,
        t: tierOf(h.rank || 999, total),
        a: list,
        sp,
        core,
      };
    })
    .sort((x, y) => x.r - y.r);

  function countText(v) {
    const n = Number(v) || 0;
    return n >= 10000 ? (n / 10000).toFixed(1) + " 万" : n.toLocaleString("zh-CN");
  }

  function heroLabel(h) {
    return h && (h.s || h.n) ? (h.s || h.n) : "";
  }

  function augmentLabel(v) {
    if (Array.isArray(v)) return v[0] || "";
    if (v && typeof v === "object") return v.n || v.name || "";
    return "";
  }

  function latestDataCommit() {
    try {
      const args = ["-sS", "-L", "--max-time", "15", "-H", "User-Agent: HexHelper"];
      if (IS_WIN) args.push("--ssl-no-revoke");
      args.push("https://api.github.com/repos/czgreat/aramhex-data/commits?per_page=1");
      const raw = execFileSync(CURL, args, { encoding: "utf8" });
      const list = JSON.parse(raw);
      const c = Array.isArray(list) ? list[0] : list;
      if (!c) return null;
      return {
        message: String((c.commit && c.commit.message) || "").trim(),
        sha: c.sha || "",
        date: (c.commit && c.commit.committer && c.commit.committer.date) || "",
        url: c.html_url || "https://github.com/czgreat/aramhex-data/commits/main",
      };
    } catch (_) {
      return null;
    }
  }

  function writeAnnouncements(previous, payload) {
    const annPath = path.join(ROOT, "data", "announcements.js");
    const old = readWindowVar(annPath, "window.HD_ANNOUNCEMENTS") || {};
    const commit = latestDataCommit();
    const now = new Date().toISOString();
    const oldHeroes = new Map((previous && previous.heroes || []).map((h) => [String(h.i), heroLabel(h)]));
    const newHeroes = new Map(payload.heroes.map((h) => [String(h.i), heroLabel(h)]));
    const oldAugs = new Map(Object.entries(previous && previous.augs || {}).map(([id, v]) => [String(id), augmentLabel(v)]));
    const newAugs = new Map(Object.entries(payload.augs).map(([id, v]) => [String(id), augmentLabel(v)]));
    const diff = (a, b) => [...a.keys()].filter((id) => !b.has(id)).map((id) => a.get(id)).filter(Boolean);

    const changes = previous ? {
      addedHeroes: diff(newHeroes, oldHeroes).slice(0, 8),
      removedHeroes: diff(oldHeroes, newHeroes).slice(0, 8),
      addedAugs: diff(newAugs, oldAugs).slice(0, 8),
      removedAugs: diff(oldAugs, newAugs).slice(0, 8),
      addedHeroCount: diff(newHeroes, oldHeroes).length,
      removedHeroCount: diff(oldHeroes, newHeroes).length,
      addedAugCount: diff(newAugs, oldAugs).length,
      removedAugCount: diff(oldAugs, newAugs).length,
    } : { addedHeroes: [], removedHeroes: [], addedAugs: [], removedAugs: [], addedHeroCount: 0, removedHeroCount: 0, addedAugCount: 0, removedAugCount: 0 };

    const entry = {
      kind: "data",
      id: payload.patch + "@" + (payload.updated || now),
      patch: payload.patch,
      date: payload.updated || (commit && commit.date) || now,
      generatedAt: now,
      title: "数据更新：" + payload.patch,
      summary: "样本 " + countText(payload.matches) + " 局 · " + payload.heroes.length + " 名英雄 · " + Object.keys(payload.augs).length + " 个海克斯",
      stats: { matches: payload.matches || 0, heroes: payload.heroes.length, augs: Object.keys(payload.augs).length },
      changes,
      note: commit ? commit.message.slice(0, 700) : "",
      source: "aramhex-data",
      sourceUrl: (commit && commit.url) || "https://github.com/czgreat/aramhex-data/commits/main",
    };

    const entries = (Array.isArray(old.entries) ? old.entries : [])
      .filter((e) => !(e && e.kind === "data" && e.patch === payload.patch))
      .slice(0, 11);
    entries.unshift(entry);

    const balance = Array.isArray(old.balance) ? old.balance : [];
    const out = { v: 1, generatedAt: now, entries, balance };
    fs.mkdirSync(path.dirname(annPath), { recursive: true });
    fs.writeFileSync(
      annPath,
      "/* 自动生成，请勿手改。更新公告；数据来源 aramhex-data（CC BY-NC 4.0） */\n" +
        "window.HD_ANNOUNCEMENTS=" + JSON.stringify(out) + ";\n",
      "utf8"
    );
    log("[公告] 已生成 data/announcements.js：" + entry.title);
  }

  const coreMeta = patchMeta && patchMeta.components && patchMeta.components.core;
  const coreAsOf = (coreMeta && (coreMeta.end_exclusive || (coreMeta.reused_from && coreMeta.reused_from.end_exclusive)))
    || latest.snapshot_at
    || null;
  const payload = {
    v: 1,
    generatedAt: new Date().toISOString(),
    coreAsOf,
    patch: latest.patch,
    mode: latest.mode || "normal",
    updated: latest.snapshot_at || null,
    matches: latest.matches || null,
    heroes,
    augs,
    items,
    spells,
  };

  const previousData = readWindowVar(OUT, "window.HD_DATA");
  log("[4/4] 写入 data/data.js ...");
  const json = JSON.stringify(payload);
  fs.writeFileSync(
    OUT,
    "/* 自动生成，请勿手改。数据：aramhex-data（CC BY-NC 4.0）；快照 " +
      (payload.updated || "?") + " */\n" +
      "window.HD_DATA=" + json + ";\n",
    "utf8"
  );
  try {
    writeAnnouncements(previousData, payload);
  } catch (e) {
    log("[公告] 生成失败（不影响数据）：" + e.message);
  }
  try {
    log("[公告] 抓取官方平衡改动 ...");
    execFileSync(process.execPath, [path.join(SCRIPT_DIR, "fetch-balance-notes.js")], { stdio: "inherit" });
  } catch (e) {
    log("[公告] 平衡改动抓取失败（不影响数据）：" + e.message);
  }

  // 生成成功后删除解压目录（保留压缩包，3 天内再运行可复用）
  try { fs.rmSync(REPO, { recursive: true, force: true }); } catch (_) {}

  const sizeMB = (fs.statSync(OUT).size / 1048576).toFixed(2);
  log("");
  log("完成：版本 " + payload.patch + "，英雄 " + heroes.length + " 个，海克斯 " + Object.keys(augs).length + " 个");
  log("数据快照：" + (payload.updated || "未知") + "，样本对局：" + (payload.matches || "?"));
  log("输出文件：" + OUT + "（" + sizeMB + " MB）");

  // 顺便补齐图标（失败不影响数据）
  try {
    log("");
    log("[图标] 检查并更新英雄 / 海克斯图标 ...");
    execFileSync(process.execPath, [path.join(SCRIPT_DIR, "fetch-icons.js")], { stdio: "inherit" });
  } catch (e) {
    log("[图标] 更新失败（不影响数据）：" + e.message);
  }

  // 海克斯效果说明（失败不影响数据）
  try {
    log("");
    log("[说明] 更新海克斯效果说明 ...");
    execFileSync(process.execPath, [path.join(SCRIPT_DIR, "fetch-text.js")], { stdio: "inherit" });
  } catch (e) {
    log("[说明] 更新失败（不影响数据）：" + e.message);
  }

  // 英雄技能说明（失败不影响数据）
  try {
    log("");
    log("[技能] 更新英雄技能说明 ...");
    execFileSync(process.execPath, [path.join(SCRIPT_DIR, "fetch-skills.js")], { stdio: "inherit" });
  } catch (e) {
    log("[技能] 更新失败（不影响数据）：" + e.message);
  }

  // 出装流派（海斗一图流，失败不影响数据）
  try {
    log("");
    log("[流派] 更新出装流派 ...");
    execFileSync(process.execPath, [path.join(SCRIPT_DIR, "fetch-builds.js")], { stdio: "inherit" });
  } catch (e) {
    log("[流派] 更新失败（不影响数据）：" + e.message);
  }

  // AramMeta 提升/置信度（当前版本聚合数据，失败不影响数据）
  try {
    log("");
    log("[AramMeta] 更新提升列 ...");
    execFileSync(process.execPath, [path.join(SCRIPT_DIR, "fetch-ameta.js")], { stdio: "inherit" });
  } catch (e) {
    log("[AramMeta] 更新失败（不影响数据）：" + e.message);
  }

  // 鞋子对比（AramMeta 每英雄前 3 双，失败不影响数据）
  try {
    log("");
    log("[鞋子] 更新鞋子对比 ...");
    execFileSync(process.execPath, [path.join(SCRIPT_DIR, "fetch-boots.js")], { stdio: "inherit" });
  } catch (e) {
    log("[鞋子] 更新失败（不影响数据）：" + e.message);
  }

  // 命运之武器推荐（AramMeta，失败不影响数据）
  try {
    log("");
    log("[命运] 更新命运之武器 ...");
    execFileSync(process.execPath, [path.join(SCRIPT_DIR, "fetch-destiny.js")], { stdio: "inherit" });
  } catch (e) {
    log("[命运] 更新失败（不影响数据）：" + e.message);
  }

  // 数据自检（只提示，不阻断）
  try {
    log("");
    log("[自检] 检查数据完整性 ...");
    execFileSync(process.execPath, [path.join(SCRIPT_DIR, "check-data.js")], { stdio: "inherit" });
  } catch (e) {
    log("[自检] 运行失败：" + e.message);
  }
  log("");
  log("刷新「HexHelper.html」即可看到新数据和更新公告。");
})();
