'use strict';
const express = require('express');
const db = require('../../db');
const orders = require('../../services/orders');
const { requireAdmin, publicUser } = require('../../middleware/auth');
const U = require('../../lib/util');
const { asyncH, bad, HttpError } = U;
const { audit, pageOf } = require('./shared');

const router = express.Router();

// ---------- العملاء ----------
router.get('/customers', asyncH(async (req, res) => {
  const { limit, offset } = pageOf(req.query);
  const params = [];
  let w = "WHERE u.role = 'customer'";
  if (req.query.q) { w += ' AND (u.name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)'; const q = `%${String(req.query.q).trim()}%`; params.push(q, q, q); }
  const total = (await db.query(`SELECT COUNT(*) AS n FROM users u ${w}`, params))[0].n;
  const rows = await db.query(`SELECT u.id, u.name, u.email, u.phone, u.email_verified, u.is_blocked, u.created_at,
    (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS orders_count,
    (SELECT COALESCE(SUM(o.total),0) FROM orders o WHERE o.user_id = u.id AND o.status = 'completed') AS spent
    FROM users u ${w} ORDER BY u.id DESC LIMIT ${limit} OFFSET ${offset}`, params);
  res.json({ total, rows });
}));
router.get('/customers/:id', asyncH(async (req, res) => {
  const u = (await db.query("SELECT * FROM users WHERE id = ? AND role = 'customer'", [Number(req.params.id)]))[0];
  if (!u) throw new HttpError(404, 'العميل غير موجود');
  res.json({
    user: { ...publicUser(u), is_blocked: u.is_blocked, admin_note: u.admin_note },
    orders: await db.query('SELECT id, code, status, total, type, created_at FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 50', [u.id]),
    addresses: await db.query('SELECT * FROM addresses WHERE user_id = ?', [u.id]),
  });
}));
router.patch('/customers/:id', asyncH(async (req, res) => {
  const id = Number(req.params.id), b = req.body || {};
  const u = (await db.query("SELECT * FROM users WHERE id = ? AND role = 'customer'", [id]))[0];
  if (!u) throw new HttpError(404, 'العميل غير موجود');
  await db.run('UPDATE users SET is_blocked = ?, admin_note = ? WHERE id = ?', [b.is_blocked === undefined ? u.is_blocked : U.bool(b.is_blocked), b.admin_note !== undefined ? U.text(b.admin_note, { max: 500 }) : u.admin_note, id]);
  await audit(req, 'customer.update', 'user', id, b.is_blocked ? 'blocked' : '');
  res.json({ ok: true });
}));

module.exports = router;
