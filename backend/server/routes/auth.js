'use strict';
const express = require('express');
const db = require('../db');
const config = require('../config');
const { hashPassword, verifyPassword, randomToken, sha256, rateLimit, parseCookies } = require('../lib/security');
const { publicUser, setSession, clearSession, requireAuth } = require('../middleware/auth');
const { T } = require('../services/emailTemplates');
const { sendMail } = require('../services/mailer');
const U = require('../lib/util');
const { asyncH, bad, HttpError } = U;

const router = express.Router();
const deps = { fetch: (...a) => globalThis.fetch(...a) }; // قابل للاستبدال في الاختبارات

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 25, message: 'محاولات كثيرة، حاول بعد شوية' });

function checkPassword(pw) {
  if (typeof pw !== 'string' || pw.length < 8) throw bad('كلمة المرور لازم تكون 8 أحرف على الأقل');
  if (pw.length > 100) throw bad('كلمة المرور طويلة جدًا');
  if (!/[A-Za-z\u0600-\u06FF]/.test(pw) || !/\d/.test(pw)) throw bad('كلمة المرور لازم تحتوي على حروف وأرقام');
}
async function issueToken(userId, type, hours) {
  const raw = randomToken(32);
  await db.run('INSERT INTO auth_tokens (user_id, type, token_hash, expires_at, created_at) VALUES (?,?,?,?,?)',
    [userId, type, sha256(raw), new Date(Date.now() + hours * 3600e3).toISOString().slice(0, 19).replace('T', ' '), db.now()]);
  return raw;
}
async function consumeToken(raw, type) {
  const rows = await db.query('SELECT * FROM auth_tokens WHERE token_hash = ? AND type = ?', [sha256(String(raw || '')), type]);
  const t = rows[0];
  if (!t || t.used_at || t.expires_at < db.now()) throw bad('الرابط غير صالح أو انتهت صلاحيته');
  await db.run('UPDATE auth_tokens SET used_at = ? WHERE id = ?', [db.now(), t.id]);
  return t;
}
async function sendVerification(user) {
  const raw = await issueToken(user.id, 'verify', 48);
  sendMail(T.verify_email({ name: user.name, url: `${config.baseUrl}/verify-email?token=${raw}` }), user.email, 'verify_email');
}

router.post('/register', authLimiter, asyncH(async (req, res) => {
  const b = req.body || {};
  const name = U.str(b.name, { required: true, max: 120, min: 2, name: 'الاسم' });
  const email = String(b.email || '').trim().toLowerCase();
  if (!U.isEmail(email)) throw bad('البريد الإلكتروني غير صحيح');
  const phone = U.normalizePhone(b.phone);
  if (!phone) throw bad('رقم الموبايل غير صحيح (مثال: 01012345678)');
  checkPassword(b.password);
  const ex = await db.query('SELECT id FROM users WHERE email = ?', [email]);
  if (ex.length) throw new HttpError(409, 'البريد ده مسجل بالفعل، سجّل دخول أو استعد كلمة المرور');
  const r = await db.run('INSERT INTO users (name, email, phone, password_hash, role, email_verified, created_at, last_login_at) VALUES (?,?,?,?,?,?,?,?)',
    [name, email, phone, await hashPassword(b.password), 'customer', 0, db.now(), db.now()]);
  const user = (await db.query('SELECT * FROM users WHERE id = ?', [r.insertId]))[0];
  sendVerification(user);
  setSession(res, user);
  res.status(201).json({ user: publicUser(user) });
}));

router.post('/login', authLimiter, asyncH(async (req, res) => {
  const email = String((req.body || {}).email || '').trim().toLowerCase();
  const pw = String((req.body || {}).password || '');
  const u = (await db.query('SELECT * FROM users WHERE email = ?', [email]))[0];
  if (u && !u.password_hash && u.google_id) throw bad('الحساب ده مسجل بجوجل، استخدم زر "الدخول بجوجل"');
  if (!u || !(await verifyPassword(pw, u.password_hash))) throw new HttpError(401, 'البريد أو كلمة المرور غير صحيحة');
  if (u.is_blocked) throw new HttpError(403, 'تم إيقاف هذا الحساب، تواصل مع المطعم');
  await db.run('UPDATE users SET last_login_at = ? WHERE id = ?', [db.now(), u.id]);
  setSession(res, u);
  res.json({ user: publicUser(u) });
}));

router.post('/logout', (req, res) => { clearSession(res); res.json({ ok: true }); });
router.get('/me', (req, res) => res.json({ user: publicUser(req.user) || null }));

router.post('/verify-email', asyncH(async (req, res) => {
  const t = await consumeToken((req.body || {}).token, 'verify');
  await db.run('UPDATE users SET email_verified = 1 WHERE id = ?', [t.user_id]);
  const u = (await db.query('SELECT * FROM users WHERE id = ?', [t.user_id]))[0];
  sendMail(T.welcome({ name: u.name }), u.email, 'welcome');
  res.json({ ok: true });
}));
router.post('/resend-verification', requireAuth, rateLimit({ windowMs: 3600e3, max: 5 }), asyncH(async (req, res) => {
  if (req.user.email_verified) throw bad('البريد مؤكد بالفعل');
  await sendVerification(req.user);
  res.json({ ok: true });
}));

router.post('/forgot-password', authLimiter, asyncH(async (req, res) => {
  const email = String((req.body || {}).email || '').trim().toLowerCase();
  const u = (await db.query('SELECT * FROM users WHERE email = ?', [email]))[0];
  if (u && !u.is_blocked) {
    const raw = await issueToken(u.id, 'reset', 1);
    sendMail(T.reset_password({ name: u.name, url: `${config.baseUrl}/reset-password?token=${raw}` }), u.email, 'reset_password');
  }
  res.json({ ok: true }); // نفس الرد دايمًا عشان ما نكشفش الإيميلات المسجلة
}));
router.post('/reset-password', authLimiter, asyncH(async (req, res) => {
  checkPassword((req.body || {}).password);
  const t = await consumeToken((req.body || {}).token, 'reset');
  await db.run('UPDATE users SET password_hash = ?, email_verified = 1 WHERE id = ?', [await hashPassword(req.body.password), t.user_id]);
  await db.run("UPDATE auth_tokens SET used_at = ? WHERE user_id = ? AND type = 'reset' AND used_at IS NULL", [db.now(), t.user_id]);
  const u = (await db.query('SELECT * FROM users WHERE id = ?', [t.user_id]))[0];
  sendMail(T.password_changed({ name: u.name }), u.email, 'password_changed');
  res.json({ ok: true });
}));

// ---------- الملف الشخصي ----------
router.patch('/profile', requireAuth, asyncH(async (req, res) => {
  const b = req.body || {};
  const name = U.str(b.name, { required: true, max: 120, min: 2, name: 'الاسم' });
  const phone = b.phone ? U.normalizePhone(b.phone) : null;
  if (b.phone && !phone) throw bad('رقم الموبايل غير صحيح');
  await db.run('UPDATE users SET name = ?, phone = ? WHERE id = ?', [name, phone, req.user.id]);
  res.json({ user: publicUser((await db.query('SELECT * FROM users WHERE id = ?', [req.user.id]))[0]) });
}));
router.post('/change-password', requireAuth, authLimiter, asyncH(async (req, res) => {
  const b = req.body || {};
  if (req.user.password_hash && !(await verifyPassword(String(b.current || ''), req.user.password_hash))) throw bad('كلمة المرور الحالية غير صحيحة');
  checkPassword(b.password);
  await db.run('UPDATE users SET password_hash = ? WHERE id = ?', [await hashPassword(b.password), req.user.id]);
  sendMail(T.password_changed({ name: req.user.name }), req.user.email, 'password_changed');
  res.json({ ok: true });
}));
router.delete('/account', requireAuth, asyncH(async (req, res) => {
  if (req.user.role === 'admin') throw bad('لا يمكن حذف حساب الأدمن من هنا');
  const active = await db.query("SELECT id FROM orders WHERE user_id = ? AND status NOT IN ('completed','cancelled','rejected')", [req.user.id]);
  if (active.length) throw bad('عندك طلبات جارية، لازم تتم أو تتلغي قبل حذف الحساب');
  // نحافظ على سجل الطلبات للمحاسبة: نخفي بيانات الحساب بدل الحذف النهائي
  await db.run("UPDATE users SET name = 'حساب محذوف', email = ?, phone = NULL, password_hash = NULL, google_id = NULL, avatar_url = NULL, is_blocked = 1 WHERE id = ?", [`deleted-${req.user.id}-${Date.now()}@deleted.local`, req.user.id]);
  await db.run('DELETE FROM addresses WHERE user_id = ?', [req.user.id]);
  clearSession(res);
  res.json({ ok: true });
}));

// ---------- العناوين ----------
function addrFields(b) {
  return [
    U.str(b.label, { max: 60 }) || 'المنزل', U.str(b.neighborhood, { max: 120 }),
    U.str(b.street, { required: true, max: 200, name: 'اسم الشارع' }), U.str(b.building, { required: true, max: 60, name: 'رقم العمارة' }),
    U.str(b.floor, { max: 20 }), U.str(b.apartment, { max: 20 }), U.str(b.landmark, { max: 200 }),
    b.lat != null && b.lat !== '' ? U.num(b.lat, { min: -90, max: 90 }) : null, b.lng != null && b.lng !== '' ? U.num(b.lng, { min: -180, max: 180 }) : null,
  ];
}
router.get('/addresses', requireAuth, asyncH(async (req, res) => {
  res.json({ addresses: await db.query('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC', [req.user.id]) });
}));
router.post('/addresses', requireAuth, asyncH(async (req, res) => {
  const f = addrFields(req.body || {});
  const count = (await db.query('SELECT COUNT(*) AS n FROM addresses WHERE user_id = ?', [req.user.id]))[0].n;
  if (count >= 10) throw bad('الحد الأقصى 10 عناوين');
  const def = U.bool((req.body || {}).is_default) || count === 0 ? 1 : 0;
  if (def) await db.run('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [req.user.id]);
  const r = await db.run('INSERT INTO addresses (user_id, label, neighborhood, street, building, floor, apartment, landmark, lat, lng, is_default, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', [req.user.id, ...f, def, db.now()]);
  res.status(201).json({ id: r.insertId });
}));
router.put('/addresses/:id', requireAuth, asyncH(async (req, res) => {
  const a = (await db.query('SELECT id FROM addresses WHERE id = ? AND user_id = ?', [Number(req.params.id), req.user.id]))[0];
  if (!a) throw new HttpError(404, 'العنوان غير موجود');
  const f = addrFields(req.body || {});
  const def = U.bool((req.body || {}).is_default);
  if (def) await db.run('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [req.user.id]);
  await db.run('UPDATE addresses SET label=?, neighborhood=?, street=?, building=?, floor=?, apartment=?, landmark=?, lat=?, lng=?, is_default=? WHERE id = ?', [...f, def, a.id]);
  res.json({ ok: true });
}));
router.delete('/addresses/:id', requireAuth, asyncH(async (req, res) => {
  await db.run('DELETE FROM addresses WHERE id = ? AND user_id = ?', [Number(req.params.id), req.user.id]);
  res.json({ ok: true });
}));

// ---------- Google OAuth (Authorization Code) ----------
const redirectUri = () => `${config.baseUrl}/api/auth/google/callback`;
router.get('/google/status', (req, res) => res.json({ enabled: !!config.google.clientId }));
router.get('/google', (req, res) => {
  if (!config.google.clientId) return res.redirect('/login?error=google_not_configured');
  const state = randomToken(16);
  const next = typeof req.query.next === 'string' && req.query.next.startsWith('/') && !req.query.next.startsWith('//') ? req.query.next : '/';
  res.cookie('hz_oauth', `${state}|${next}`, { httpOnly: true, sameSite: 'lax', secure: config.isProd, maxAge: 600000, path: '/' });
  const q = new URLSearchParams({ client_id: config.google.clientId, redirect_uri: redirectUri(), response_type: 'code', scope: 'openid email profile', state, prompt: 'select_account' });
  res.redirect('https://accounts.google.com/o/oauth2/v2/auth?' + q);
});
router.get('/google/callback', asyncH(async (req, res) => {
  const [state, next] = String(parseCookies(req.headers.cookie).hz_oauth || '|/').split('|');
  res.clearCookie('hz_oauth', { path: '/' });
  const fail = (code) => res.redirect('/login?error=' + code);
  if (!config.google.clientId) return fail('google_not_configured');
  if (req.query.error || !req.query.code || !state || req.query.state !== state) return fail('google_failed');
  const tok = await deps.fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code: String(req.query.code), client_id: config.google.clientId, client_secret: config.google.clientSecret, redirect_uri: redirectUri(), grant_type: 'authorization_code' }),
  }).then((r) => r.json());
  if (!tok.access_token) return fail('google_failed');
  const info = await deps.fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: 'Bearer ' + tok.access_token } }).then((r) => r.json());
  if (!info.email || info.email_verified === false) return fail('google_failed');
  const email = String(info.email).toLowerCase();
  let u = (await db.query('SELECT * FROM users WHERE google_id = ? OR email = ?', [info.sub, email]))[0];
  if (u && u.is_blocked) return fail('blocked');
  if (!u) {
    const r = await db.run('INSERT INTO users (name, email, role, email_verified, google_id, avatar_url, created_at, last_login_at) VALUES (?,?,?,?,?,?,?,?)',
      [String(info.name || email.split('@')[0]).slice(0, 120), email, 'customer', 1, info.sub, info.picture || null, db.now(), db.now()]);
    u = (await db.query('SELECT * FROM users WHERE id = ?', [r.insertId]))[0];
    sendMail(T.welcome({ name: u.name }), u.email, 'welcome');
  } else {
    await db.run('UPDATE users SET google_id = ?, email_verified = 1, avatar_url = COALESCE(avatar_url, ?), last_login_at = ? WHERE id = ?', [info.sub, info.picture || null, db.now(), u.id]);
    u = (await db.query('SELECT * FROM users WHERE id = ?', [u.id]))[0];
  }
  setSession(res, u);
  res.redirect(next && next.startsWith('/') && !next.startsWith('//') ? next : '/');
}));

module.exports = router;
module.exports.deps = deps;
