'use strict';
const express = require('express');
const db = require('../../db');
const config = require('../../config');
const { T } = require('../../services/emailTemplates');
const { sendMail } = require('../../services/mailer');
const { randomToken, sha256 } = require('../../lib/security');
const U = require('../../lib/util');
const { asyncH, bad, HttpError } = U;
const { audit } = require('./shared');

const router = express.Router();

// ---------- الأدمن ----------
router.get('/admins', asyncH(async (req, res) => {
  res.json({ admins: (await db.query("SELECT id, name, email, phone, email_verified, last_login_at, created_at, password_hash FROM users WHERE role = 'admin' ORDER BY id")).map((a) => ({ ...a, has_password: !!a.password_hash, password_hash: undefined })) });
}));
router.post('/admins', asyncH(async (req, res) => {
  const b = req.body || {};
  const name = U.str(b.name, { required: true, max: 120, name: 'الاسم' });
  const email = String(b.email || '').trim().toLowerCase();
  if (!U.isEmail(email)) throw bad('البريد غير صحيح');
  const phone = b.phone ? U.normalizePhone(b.phone) : null;
  let u = (await db.query('SELECT * FROM users WHERE email = ?', [email]))[0];
  if (u && u.role === 'admin') throw bad('هذا المستخدم أدمن بالفعل');
  if (u) await db.run("UPDATE users SET role = 'admin', email_verified = 1 WHERE id = ?", [u.id]);
  else {
    const r = await db.run("INSERT INTO users (name, email, phone, role, email_verified, created_at) VALUES (?,?,?,?,1,?)", [name, email, phone, 'admin', db.now()]);
    u = { id: r.insertId, name, email };
  }
  const raw = randomToken(32);
  await db.run('INSERT INTO auth_tokens (user_id, type, token_hash, expires_at, created_at) VALUES (?,?,?,?,?)', [u.id, 'reset', sha256(raw), new Date(Date.now() + 48 * 3600e3).toISOString().slice(0, 19).replace('T', ' '), db.now()]);
  sendMail(T.admin_invite({ name: u.name || name, url: `${config.baseUrl}/reset-password?token=${raw}` }), email, 'admin_invite');
  await audit(req, 'admin.create', 'user', u.id, email);
  res.status(201).json({ id: u.id });
}));
router.delete('/admins/:id', asyncH(async (req, res) => {
  const id = Number(req.params.id);
  const admins = await db.query("SELECT id FROM users WHERE role = 'admin'");
  if (!admins.find((a) => a.id === id)) throw new HttpError(404, 'غير موجود');
  if (admins.length <= 1) throw bad('لا يمكن حذف آخر أدمن');
  if (id === req.user.id) throw bad('لا يمكنك إزالة نفسك');
  await db.run("UPDATE users SET role = 'customer' WHERE id = ?", [id]);
  await audit(req, 'admin.remove', 'user', id);
  res.json({ ok: true });
}));

module.exports = router;
