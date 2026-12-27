'use strict';
const path = require('path');
const express = require('express');
const config = require('./config');
const { parseCookies } = require('./lib/security');
const { attachUser, sameOrigin } = require('./middleware/auth');
const mailer = require('./services/mailer');

function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // ترويسات الأمان
  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'SAMEORIGIN',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'geolocation=(self), camera=(), microphone=()',
    });
    next();
  });
  app.use(express.json({ limit: '200kb' }));
  app.use((req, res, next) => { req.cookies = parseCookies(req.headers.cookie); next(); });
  app.use(sameOrigin);

  // ملفات الواجهة (اختياري): الافتراضي إن الـ frontend بيشتغل لوحده في مجلده
  const pub = config.frontendDir;
  if (config.serveFrontend) app.use(express.static(pub, { maxAge: config.isProd ? '7d' : 0, index: false, extensions: [] }));

  // واجهات الـ API
  app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  app.use('/api/auth', attachUser, require('./routes/auth'));
  app.use('/api/admin', attachUser, require('./routes/admin'));
  app.use('/api', attachUser, require('./routes/public'));
  app.use('/api', (req, res) => res.status(404).json({ error: 'المسار غير موجود' }));

  // معاينة الإيميلات أثناء التطوير (بدون SMTP)
  if (!config.isProd && config.mail.transport === 'file') {
    app.get('/dev/emails', (req, res) => {
      const rows = mailer.listDevEmails().map((e) => `<li><a href="/dev/emails/${encodeURIComponent(e.file)}">${e.subject}</a> <small>→ ${e.to}</small></li>`).join('');
      res.type('html').send(`<!doctype html><meta charset="utf-8"><body dir="rtl" style="font-family:Tahoma;max-width:760px;margin:30px auto;line-height:2"><h2>📬 الإيميلات المرسلة (وضع التطوير)</h2><ul>${rows || '<li>لا توجد رسائل بعد</li>'}</ul></body>`);
    });
    app.get('/dev/emails/:file', (req, res) => {
      const html = mailer.readDevEmail(req.params.file);
      if (!html) return res.status(404).send('غير موجود');
      res.type('html').send(html);
    });
  }

  if (!config.serveFrontend) {
    app.get('/', (req, res) => res.json({ ok: true, name: 'hadramout-api', hint: 'شغّل مجلد frontend (npm start) وافتح http://localhost:5173' }));
    app.use((req, res) => res.status(404).json({ error: 'المسار غير موجود' }));
  } else {
  // صفحات الموقع (SPA): أي مسار غير API يرجع index.html
  const sendApp = (file) => (req, res) => res.sendFile(path.join(pub, file));
  app.get('/admin', sendApp('admin.html'));
  app.get('/admin/*', sendApp('admin.html'));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.includes('.')) return next();
    sendApp('index.html')(req, res);
  });
  app.use((req, res) => res.status(404).send('Not found'));
  }

  // معالج الأخطاء
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    const status = err.status || (err.type === 'entity.parse.failed' ? 400 : 500);
    if (status >= 500) console.error('[error]', req.method, req.url, err);
    if (!res.headersSent) {
      res.status(status).json({ error: status >= 500 ? 'حصل خطأ في السيرفر، حاول مرة أخرى' : (err.message || 'خطأ') });
    }
  });
  return app;
}
module.exports = { createApp };
