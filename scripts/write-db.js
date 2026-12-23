/**
 * HexHelper · 把 announcements-balance.json 的手动条目合并进 SQLite
 *
 * 用法：node scripts/write-db.js
 * 完整数据更新请运行 scripts/update-data.js，各抓取脚本会直接写入数据库。
 */
"use strict";

const db = require("./db");

function writeDb() {
  const announcements = db.loadAnnouncements() || { v: 1, entries: [], balance: [] };
  const saved = db.saveAnnouncements(announcements);
  console.log("[写库] 已合并手动平衡改动，当前公告 " +
    ((saved.entries && saved.entries.length) || 0) + " 期，平衡 " +
    ((saved.balance && saved.balance.length) || 0) + " 条");
}

if (require.main === module) {
  try {
    writeDb();
  } catch (e) {
    console.error("[写库] 失败：" + (e && e.message ? e.message : e));
    process.exit(1);
  }
}

module.exports = { writeDb };
