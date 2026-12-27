'use strict';
const fs = require('fs');
const path = require('path');

// قارئ بسيط لملف .env (بدون مكتبات)
function loadEnv(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m || line.trim().startsWith('#')) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (process.env[m[1]] === undefined) process.env[m[1]] = v;
  }
}
loadEnv(path.join(__dirname, '..', '.env'));

const e = process.env;
const port = Number(e.PORT) || 3000;
const config = {
  root: path.join(__dirname, '..'),
  frontendDir: path.resolve(e.FRONTEND_DIR || path.join(__dirname, '..', '..', 'frontend')),
  serveFrontend: e.SERVE_FRONTEND === 'true',
  port,
  baseUrl: (e.BASE_URL || `http://localhost:${port}`).replace(/\/$/, ''),
  isProd: e.NODE_ENV === 'production',
  jwtSecret: e.JWT_SECRET || 'dev-secret-change-me',
  sessionDays: 7,
  rateMultiplier: Number(e.RATE_LIMIT_MULTIPLIER) || 1,
  db: {
    driver: e.DB_DRIVER || 'mysql',
    host: e.DB_HOST || '127.0.0.1',
    port: Number(e.DB_PORT) || 3306,
    user: e.DB_USER || 'root',
    password: e.DB_PASSWORD || '',
    database: e.DB_NAME || 'hadramout',
    sqliteFile: e.SQLITE_FILE || ':memory:',
  },
  admin: {
    name: e.ADMIN_NAME || 'مدير المطعم',
    email: (e.ADMIN_EMAIL || 'admin@hadramout.local').toLowerCase(),
    password: e.ADMIN_PASSWORD || 'Admin@12345',
  },
  notifyEmail: e.NOTIFY_EMAIL || e.ADMIN_EMAIL || 'admin@hadramout.local',
  mail: {
    transport: e.MAIL_TRANSPORT || (e.SMTP_HOST ? 'smtp' : 'file'),
    from: e.MAIL_FROM || 'حضرموت عز المندي <no-reply@hadramout.local>',
    host: e.SMTP_HOST || '',
    port: Number(e.SMTP_PORT) || 587,
    secure: e.SMTP_SECURE === 'true',
    user: e.SMTP_USER || '',
    pass: e.SMTP_PASS || '',
  },
  google: { clientId: e.GOOGLE_CLIENT_ID || '', clientSecret: e.GOOGLE_CLIENT_SECRET || '' },
  cloudinary: {
    cloudName: e.CLOUDINARY_CLOUD_NAME || '',
    apiKey: e.CLOUDINARY_API_KEY || '',
    apiSecret: e.CLOUDINARY_API_SECRET || '',
    folder: e.CLOUDINARY_FOLDER || 'hadramout',
  },
};
if (config.isProd && config.jwtSecret === 'dev-secret-change-me') {
  console.warn('⚠️  JWT_SECRET غير مضبوط في الإنتاج!');
}
module.exports = config;
