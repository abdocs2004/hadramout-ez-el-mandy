'use strict';
const db = require('../db');
const config = require('../config');
const { verifyJwt, signJwt, parseCookies } = require('../lib/security');
const { HttpError } = require('../lib/util');

const COOKIE = 'hz_session';

function publicUser(u) {
  return u && { id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, email_verified: !!u.email_verified, avatar_url: u.avatar_url, has_password: !!u.password_hash, created_at: u.created_at };
}
function setSession(res, user) {
  const token = signJwt({ sub: user.id, role: user.role });
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: config.isProd, maxAge: config.sessionDays * 86400 * 1000, path: '/' });
}
function clearSession(res) { res.clearCookie(COOKIE, { path: '/' }); }

// يقرأ الجلسة ويحمّل المستخدم من قاعدة البيانات (عشان الحظر والصلاحيات تسري فورًا)
async function attachUser(req, res, next) {
  try {
    req.cookies = req.cookies || parseCookies(req.headers.cookie);
    const p = verifyJwt(req.cookies[COOKIE]);
    if (p) {
      const rows = await db.query('SELECT * FROM users WHERE id = ?', [p.sub]);
      const u = rows[0];
      if (u && !u.is_blocked) req.user = u;
    }
    next();
  } catch (e) { next(e); }
}
const requireAuth = (req, res, next) => (req.user ? next() : next(new HttpError(401, 'سجّل الدخول أولًا')));
const requireAdmin = (req, res, next) => {
  if (!req.user) return next(new HttpError(401, 'سجّل الدخول أولًا'));
  if (req.user.role !== 'admin') return next(new HttpError(403, 'غير مصرح لك'));
  next();
};

// حماية CSRF إضافية: أي طلب يغيّر بيانات لازم يجي من نفس الموقع
function sameOrigin(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.headers.origin;
  if (origin) {
    const host = req.headers.host;
    let ok = false;
    try { ok = new URL(origin).host === host || origin === config.baseUrl; } catch {}
    if (!ok) return next(new HttpError(403, 'طلب غير مسموح'));
  }
  next();
}

module.exports = { COOKIE, publicUser, setSession, clearSession, attachUser, requireAuth, requireAdmin, sameOrigin };
