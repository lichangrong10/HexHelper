/**
 * HexHelper · 本机服务
 * 同一个进程提供页面静态文件，以及查询 SQLite 的只读接口。
 */
"use strict";

const fs = require("fs");
const http = require("http");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");

const ROOT = __dirname;
const DB_PATH = path.join(ROOT, "data", "hexhelper.sqlite");
const HOST = "127.0.0.1";
const PORT = Number(process.env.PORT) || 3780;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json; charset=utf-8",
  ".woff2": "font/woff2",
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".pdf": "application/pdf",
};

function send(res, status, body, headers) {
  const payload = Buffer.isBuffer(body) ? body : Buffer.from(body || "");
  res.writeHead(status, Object.assign({
    "Content-Length": payload.length,
    "Cache-Control": "no-store",
  }, headers || {}));
  res.end(payload);
}

function sendJson(res, status, data) {
  send(res, status, JSON.stringify(data), { "Content-Type": "application/json; charset=utf-8" });
}

function openDb() {
  if (!fs.existsSync(DB_PATH)) return null;
  return new DatabaseSync(DB_PATH, { readOnly: true });
}

function kv(db, key) {
  const row = db.prepare("SELECT value FROM kv WHERE key = ?").get(key);
  return row ? JSON.parse(row.value) : null;
}

function handleApi(req, res, url) {
  const db = openDb();
  if (!db) {
    sendJson(res, 503, { error: "还没有 data/hexhelper.sqlite，请先运行「更新数据.bat」。" });
    return;
  }
  try {
    if (url.pathname === "/api/meta") {
      const meta = kv(db, "meta");
      if (!meta) return sendJson(res, 404, { error: "数据库里没有 meta" });
      return sendJson(res, 200, meta);
    }
    if (url.pathname === "/api/heroes") {
      const heroes = db.prepare("SELECT payload FROM heroes ORDER BY rank ASC").all()
        .map((row) => JSON.parse(row.payload));
      return sendJson(res, 200, { heroes });
    }
    const heroMatch = url.pathname.match(/^\/api\/heroes\/([^/]+)$/);
    if (heroMatch) {
      const id = decodeURIComponent(heroMatch[1]);
      const heroRow = db.prepare("SELECT payload FROM heroes WHERE id = ?").get(id);
      if (!heroRow) return sendJson(res, 404, { error: "没有这个英雄" });
      const guide = db.prepare("SELECT * FROM hero_guide WHERE hero_id = ?").get(id) || {};
      return sendJson(res, 200, {
        id,
        hero: JSON.parse(heroRow.payload),
        builds: guide.builds ? JSON.parse(guide.builds) : [],
        skillOrder: guide.skill_order || null,
        boots: guide.boots ? JSON.parse(guide.boots) : null,
        ameta: guide.ameta ? JSON.parse(guide.ameta) : null,
        skills: guide.skills ? JSON.parse(guide.skills) : null,
        destiny: guide.destiny ? JSON.parse(guide.destiny) : null,
      });
    }
    if (url.pathname === "/api/augments") {
      const meta = kv(db, "meta") || {};
      return sendJson(res, 200, {
        augs: meta.augs || {},
        texts: kv(db, "aug_text") || {},
      });
    }
    if (url.pathname === "/api/announcements") {
      return sendJson(res, 200, kv(db, "announcements") || { entries: [], balance: [] });
    }
    if (url.pathname === "/api/destiny") {
      return sendJson(res, 200, kv(db, "destiny"));
    }
    sendJson(res, 404, { error: "没有这个接口" });
  } catch (e) {
    sendJson(res, 500, { error: e && e.message ? e.message : String(e) });
  } finally {
    db.close();
  }
}

function safeFile(urlPath) {
  const decoded = decodeURIComponent(urlPath.split("?")[0]);
  const rel = decoded === "/" ? "index.html" : decoded.replace(/^\/+/, "");
  const file = path.resolve(ROOT, rel);
  const root = path.resolve(ROOT);
  if (file !== root && !file.startsWith(root + path.sep)) return null;
  return file;
}

function handleStatic(req, res, url) {
  const file = safeFile(url.pathname);
  if (!file) return send(res, 403, "Forbidden", { "Content-Type": "text/plain; charset=utf-8" });
  if (path.extname(file).toLowerCase() === ".sqlite") {
    return send(res, 404, "Not Found", { "Content-Type": "text/plain; charset=utf-8" });
  }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      send(res, 404, "Not Found", { "Content-Type": "text/plain; charset=utf-8" });
      return;
    }
    const ext = path.extname(file).toLowerCase();
    const type = MIME[ext] || "application/octet-stream";
    fs.readFile(file, (readErr, buf) => {
      if (readErr) {
        send(res, 500, "Read Error", { "Content-Type": "text/plain; charset=utf-8" });
        return;
      }
      send(res, 200, buf, { "Content-Type": type, "Cache-Control": ext === ".html" ? "no-store" : "public, max-age=60" });
    });
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://" + HOST + ":" + PORT);
  if (req.method !== "GET" && req.method !== "HEAD") {
    send(res, 405, "Method Not Allowed", { "Content-Type": "text/plain; charset=utf-8" });
    return;
  }
  if (url.pathname.startsWith("/api/")) {
    handleApi(req, res, url);
    return;
  }
  handleStatic(req, res, url);
});

server.listen(PORT, HOST, () => {
  console.log("HexHelper 已启动：http://" + HOST + ":" + PORT + "/HexHelper.html");
  if (!fs.existsSync(DB_PATH)) {
    console.log("还没有 data/hexhelper.sqlite，请先运行「更新数据.bat」。");
  }
});

server.on("error", (err) => {
  if (err && err.code === "EADDRINUSE") {
    console.error("端口 " + PORT + " 已被占用。如果 HexHelper 已经在运行，直接打开上面的地址即可。");
  } else {
    console.error(err);
  }
  process.exit(1);
});
