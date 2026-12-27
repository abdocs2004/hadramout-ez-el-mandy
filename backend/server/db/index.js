'use strict';
// طبقة قاعدة البيانات: MySQL للإنتاج، SQLite (مدمجة في Node) للاختبارات فقط.
const fs = require('fs');
const path = require('path');
const config = require('../config');

let impl = null;

function now() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}
function norm(params) {
  return (params || []).map((p) => {
    if (p === undefined) return null;
    if (p === true) return 1;
    if (p === false) return 0;
    if (p instanceof Date) return p.toISOString().slice(0, 19).replace('T', ' ');
    return p;
  });
}

async function createMysql() {
  const mysql = require('mysql2/promise');
  const pool = mysql.createPool({
    host: config.db.host, port: config.db.port, user: config.db.user,
    password: config.db.password, database: config.db.database,
    waitForConnections: true, connectionLimit: 10, charset: 'utf8mb4',
    dateStrings: true, decimalNumbers: true, timezone: 'Z',
  });
  pool.on('connection', (c) => c.query("SET time_zone = '+00:00'"));
  const wrap = (conn) => ({
    async query(sql, params) { const [rows] = await conn.query(sql, norm(params)); return rows; },
    async run(sql, params) {
      const [r] = await conn.query(sql, norm(params));
      return { insertId: r.insertId, affectedRows: r.affectedRows };
    },
  });
  const base = wrap(pool);
  return {
    ...base,
    kind: 'mysql',
    async tx(fn) {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const out = await fn(wrap(conn));
        await conn.commit();
        return out;
      } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
    },
    async close() { await pool.end(); },
  };
}

async function createSqlite() {
  const { DatabaseSync } = require('node:sqlite');
  const file = config.db.sqliteFile;
  const d = new DatabaseSync(file);
  d.exec('PRAGMA foreign_keys = ON');
  const api = {
    async query(sql, params) { return d.prepare(sql).all(...norm(params)).map((r) => ({ ...r })); },
    async run(sql, params) {
      const r = d.prepare(sql).run(...norm(params));
      return { insertId: Number(r.lastInsertRowid), affectedRows: Number(r.changes) };
    },
  };
  let chain = Promise.resolve();
  return {
    ...api,
    kind: 'sqlite',
    tx(fn) {
      // تسلسل المعاملات لأن SQLite اتصال واحد
      const run = async () => {
        d.exec('BEGIN');
        try { const out = await fn(api); d.exec('COMMIT'); return out; }
        catch (e) { d.exec('ROLLBACK'); throw e; }
      };
      const p = chain.then(run, run);
      chain = p.catch(() => {});
      return p;
    },
    async close() { d.close(); },
  };
}

async function init() {
  if (impl) return impl;
  impl = config.db.driver === 'sqlite' ? await createSqlite() : await createMysql();
  return impl;
}

function schemaSql(kind) {
  const raw = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  const pk = kind === 'mysql' ? 'INT AUTO_INCREMENT PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
  const tail = kind === 'mysql' ? ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci' : '';
  return raw.replace(/\{\{PK\}\}/g, pk).replace(/\{\{TAIL\}\}/g, tail)
    .split(/;\s*\n/).map((s) => s.trim()).filter(Boolean);
}

async function migrate() {
  const db = await init();
  for (const stmt of schemaSql(db.kind)) {
    try { await db.run(stmt); }
    catch (e) {
      // تجاهل "الفهرس موجود بالفعل" عند إعادة التشغيل
      if (/CREATE INDEX/i.test(stmt) && /(Duplicate key name|already exists)/i.test(e.message)) continue;
      throw e;
    }
  }
}

const proxy = new Proxy({}, {
  get(_, prop) {
    if (prop === 'init') return init;
    if (prop === 'migrate') return migrate;
    if (prop === 'now') return now;
    if (prop === 'inList') return (n) => Array(n).fill('?').join(',');
    if (!impl) throw new Error('DB not initialised — call db.init() first');
    return impl[prop];
  },
});
module.exports = proxy;
