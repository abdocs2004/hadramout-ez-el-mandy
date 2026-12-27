'use strict';
// محاكي خفيف لواجهة Express (للاختبار داخل بيئة بدون إنترنت فقط — لا يُستخدم في الإنتاج).
// بيشغّل نفس كود السيرفر على http حقيقي عشان نختبر المنطق والـ API والواجهة بالكامل.
const http = require('http');
const fs = require('fs');
const path = require('path');

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.mp4': 'video/mp4' };

function compile(p) {
  const keys = [];
  const src = p === '*' ? '(.*)' : p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\/\*/g, '(?:/(.*))?').replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; });
  return { re: new RegExp('^' + src + '/?$'), keys };
}

function Router() {
  const layers = [];
  function router(req, res, out) {
    let i = 0;
    const savedUrl = req.url, savedBase = req.baseUrl || '';
    function done(err) { req.url = savedUrl; req.baseUrl = savedBase; out(err); }
    function next(err) {
      const l = layers[i++];
      if (!l) return done(err);
      const pathname = req.url.split('?')[0];
      let handler = l.h;
      const isErr = handler.length === 4;
      if (l.type === 'use') {
        const ok = l.prefix === '' || pathname === l.prefix || pathname.startsWith(l.prefix + '/');
        if (!ok) return next(err);
        if (err && !isErr) return next(err);
        if (!err && isErr) return next();
        const before = req.url, beforeBase = req.baseUrl;
        req.url = req.url.slice(l.prefix.length) || '/'; if (req.url[0] === '?') req.url = '/' + req.url;
        req.baseUrl = beforeBase + l.prefix;
        const restoreNext = (e) => { req.url = before; req.baseUrl = beforeBase; next(e); };
        return isErr ? handler(err, req, res, restoreNext) : handler(req, res, restoreNext);
      }
      if (err) return next(err);
      if (l.method !== req.method && !(l.method === 'GET' && req.method === 'HEAD')) return next();
      const m = l.re.exec(pathname);
      if (!m) return next();
      req.params = {};
      l.keys.forEach((k, idx) => { req.params[k] = decodeURIComponent(m[idx + 1]); });
      try { handler(req, res, next); } catch (e) { next(e); }
    }
    next();
  }
  router.stack = layers;
  router.use = (...args) => {
    let prefix = '';
    if (typeof args[0] === 'string') prefix = args.shift().replace(/\/$/, '');
    for (const h of args.flat()) layers.push({ type: 'use', prefix, h });
    return router;
  };
  for (const m of ['get', 'post', 'put', 'patch', 'delete']) {
    router[m] = (p, ...hs) => { const c = compile(p); for (const h of hs.flat()) layers.push({ type: 'route', method: m.toUpperCase(), re: c.re, keys: c.keys, h }); return router; };
  }
  router.all = (p, ...hs) => { for (const m of ['get', 'post', 'put', 'patch', 'delete']) router[m](p, ...hs); return router; };
  return router;
}

function decorate(req, res, trustProxy) {
  const u = new URL(req.url, 'http://x');
  req.query = Object.fromEntries(u.searchParams);
  req.originalUrl = req.url;
  req.baseUrl = '';
  Object.defineProperty(req, 'path', { get() { return req.url.split('?')[0]; }, configurable: true });
  const xff = req.headers['x-forwarded-for'];
  Object.defineProperty(req, 'ip', { value: trustProxy && xff ? String(xff).split(',')[0].trim() : req.socket.remoteAddress, configurable: true });
  res.statusCode = 200;
  res.status = (n) => { res.statusCode = n; return res; };
  res.set = (k, v) => { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) res.setHeader(a, b); else res.setHeader(k, v); return res; };
  res.type = (t) => { res.setHeader('Content-Type', t === 'html' ? MIME['.html'] : t === 'json' ? MIME['.json'] : t); return res; };
  res.json = (o) => { if (!res.getHeader('Content-Type')) res.setHeader('Content-Type', MIME['.json']); res.end(JSON.stringify(o)); return res; };
  res.send = (b) => { if (typeof b === 'object' && !Buffer.isBuffer(b)) return res.json(b); if (typeof b === 'string' && !res.getHeader('Content-Type')) res.setHeader('Content-Type', MIME['.html']); res.end(b); return res; };
  res.redirect = (url) => { res.statusCode = 302; res.setHeader('Location', url); res.end(); };
  res.cookie = (name, val, o = {}) => {
    let c = `${name}=${encodeURIComponent(val)}; Path=${o.path || '/'}`;
    if (o.maxAge != null) c += `; Max-Age=${Math.floor(o.maxAge / 1000)}`;
    if (o.httpOnly) c += '; HttpOnly';
    if (o.secure) c += '; Secure';
    if (o.sameSite) c += `; SameSite=${o.sameSite[0].toUpperCase()}${o.sameSite.slice(1)}`;
    const prev = res.getHeader('Set-Cookie') || [];
    res.setHeader('Set-Cookie', [...(Array.isArray(prev) ? prev : [prev]), c]);
    return res;
  };
  res.clearCookie = (name, o = {}) => res.cookie(name, '', { ...o, maxAge: 0 });
  res.sendFile = (file) => {
    fs.readFile(file, (err, buf) => {
      if (err) { res.statusCode = 404; return res.end('Not found'); }
      res.setHeader('Content-Type', MIME[path.extname(file).toLowerCase()] || 'application/octet-stream');
      res.end(buf);
    });
  };
}

function express() {
  const app = Router();
  const settings = {};
  app.set = (k, v) => { settings[k] = v; };
  app.disable = () => {};
  app.handle = (req, res) => {
    decorate(req, res, !!settings['trust proxy']);
    app(req, res, (err) => {
      res.statusCode = err ? 500 : 404;
      res.end(err ? 'Internal error' : 'Not found');
    });
  };
  app.listen = (port, cb) => { const s = http.createServer(app.handle); s.listen(port, cb); return s; };
  return app;
}
express.Router = Router;
express.json = ({ limit = '100kb' } = {}) => {
  const max = /kb$/.test(limit) ? parseInt(limit) * 1024 : 1024 * 1024;
  return (req, res, next) => {
    req.body = req.body || {};
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
    const chunks = []; let size = 0;
    req.on('data', (c) => { size += c.length; if (size > max) { req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return next();
      if (!(req.headers['content-type'] || '').includes('json')) return next();
      try { req.body = JSON.parse(raw); next(); } catch { const e = new Error('JSON غير صالح'); e.status = 400; e.type = 'entity.parse.failed'; next(e); }
    });
  };
};
express.static = (dir) => (req, res, next) => {
  if (!['GET', 'HEAD'].includes(req.method)) return next();
  let p; try { p = decodeURIComponent(req.url.split('?')[0]); } catch { return next(); }
  const file = path.join(dir, p);
  if (!file.startsWith(dir)) return next();
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return next();
    res.setHeader('Content-Type', MIME[path.extname(file).toLowerCase()] || 'application/octet-stream');
    res.setHeader('Content-Length', st.size);
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
};
module.exports = express;
