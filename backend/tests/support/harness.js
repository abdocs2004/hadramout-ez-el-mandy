'use strict';
// يجهّز بيئة الاختبار: SQLite في الذاكرة + إيميلات في الذاكرة + محاكي Express
process.env.DB_DRIVER = 'sqlite';
process.env.MAIL_TRANSPORT = 'memory';
process.env.NODE_ENV = 'test';
process.env.SERVE_FRONTEND = process.env.SERVE_FRONTEND || 'true';
process.env.RATE_LIMIT_MULTIPLIER = process.env.RATE_LIMIT_MULTIPLIER || '1000';
process.env.ADMIN_EMAIL = 'admin@test.local';
process.env.ADMIN_PASSWORD = 'Admin@12345';
process.env.JWT_SECRET = 'test-secret';
process.env.GOOGLE_CLIENT_ID = 'test-google-id';
process.env.GOOGLE_CLIENT_SECRET = 'test-google-secret';
process.env.CLOUDINARY_CLOUD_NAME = 'democloud';
process.env.CLOUDINARY_API_KEY = '123456';
process.env.CLOUDINARY_API_SECRET = 'shhh';

const Module = require('module');
const mini = require('./mini-express');
const origLoad = Module._load;
Module._load = function (request, ...rest) {
  if (request === 'express') return mini;
  return origLoad.call(this, request, ...rest);
};

async function start({ port = 0 } = {}) {
  const config = require('../../server/config');
  const db = require('../../server/db');
  await db.init(); await db.migrate();
  await require('../../server/db/seed').seedAll();
  const { createApp } = require('../../server/app');
  const app = createApp();
  const server = await new Promise((resolve) => { const s = app.listen(port, () => resolve(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  if (!process.env.BASE_URL) config.baseUrl = base;
  return { base, server, db, config, mailer: require('../../server/services/mailer'), stop: () => new Promise((r) => { server.closeAllConnections && server.closeAllConnections(); server.close(r); }) };
}

// عميل HTTP بكوكيز
function client(base) {
  const jar = {};
  async function call(method, url, body, headers = {}) {
    const res = await fetch(base + url, {
      method, redirect: 'manual',
      headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), Cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '), ...headers },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    for (const c of res.headers.getSetCookie ? res.headers.getSetCookie() : []) {
      const [pair] = c.split(';'); const i = pair.indexOf('=');
      const k = pair.slice(0, i), v = pair.slice(i + 1);
      if (/Max-Age=0/i.test(c) || v === '') delete jar[k]; else jar[k] = v;
    }
    let data = null; const txt = await res.text();
    try { data = JSON.parse(txt); } catch { data = txt; }
    return { status: res.status, data, headers: res.headers };
  }
  return { jar, get: (u) => call('GET', u), post: (u, b = {}) => call('POST', u, b), put: (u, b = {}) => call('PUT', u, b), patch: (u, b = {}) => call('PATCH', u, b), del: (u) => call('DELETE', u) };
}
module.exports = { start, client };
