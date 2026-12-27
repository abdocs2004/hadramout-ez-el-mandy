'use strict';
const express = require('express');
const db = require('../../db');
const orders = require('../../services/orders');
const U = require('../../lib/util');
const { asyncH, bad, HttpError } = U;
const { audit, actor, pageOf } = require('./shared');

const router = express.Router();

// ---------- الطلبات ----------
router.get('/orders', asyncH(async (req, res) => {
  const { limit, offset } = pageOf(req.query);
  const where = [], params = [];
  if (req.query.status) {
    const list = String(req.query.status).split(',').filter(Boolean);
    if (list.length) { where.push(`o.status IN (${db.inList(list.length)})`); params.push(...list); }
  }
  if (req.query.type) { where.push('o.type = ?'); params.push(String(req.query.type)); }
  if (req.query.q) {
    const q = `%${String(req.query.q).trim()}%`;
    where.push('(o.code LIKE ? OR o.customer_name LIKE ? OR o.phone LIKE ?)'); params.push(q.toUpperCase(), q, q);
  }
  if (req.query.from) { where.push('o.created_at >= ?'); params.push(U.dt(req.query.from + 'T00:00:00Z')); }
  if (req.query.to) { where.push('o.created_at <= ?'); params.push(U.dt(req.query.to + 'T23:59:59Z')); }
  const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const total = (await db.query(`SELECT COUNT(*) AS n FROM orders o ${w}`, params))[0].n;
  const rows = await db.query(`SELECT o.id, o.code, o.customer_name, o.phone, o.type, o.payment_method, o.status, o.payment_status, o.total, o.delivery_fee, o.call_attempts, o.created_at,
      (SELECT COUNT(*) FROM order_items i WHERE i.order_id = o.id) AS items_count, o.address_json
      FROM orders o ${w} ORDER BY o.id DESC LIMIT ${limit} OFFSET ${offset}`, params);
  res.json({ total, orders: rows.map((r) => { const a = r.address_json ? JSON.parse(r.address_json) : null; delete r.address_json; return { ...r, address_short: a ? `${a.street}، عمارة ${a.building}` : null }; }) });
}));
router.get('/orders/:id', asyncH(async (req, res) => {
  const o = await orders.fullOrder(Number(req.params.id));
  if (!o) throw new HttpError(404, 'الطلب غير موجود');
  const u = (await db.query('SELECT id, name, email, phone, email_verified, created_at, is_blocked FROM users WHERE id = ?', [o.user_id]))[0];
  const prev = (await db.query("SELECT COUNT(*) AS n FROM orders WHERE user_id = ? AND status = 'completed'", [o.user_id]))[0].n;
  res.json({ order: o, customer: u, completed_orders: prev, allowed: orders.FLOW[o.status] });
}));
router.post('/orders/:id/confirm', asyncH(async (req, res) => {
  const o = await orders.confirmOrder(Number(req.params.id), req.body || {}, actor(req));
  await audit(req, 'order.confirm', 'order', o.id, `${o.code} total=${o.total}`);
  res.json({ order: o });
}));
router.post('/orders/:id/status', asyncH(async (req, res) => {
  const b = req.body || {};
  const to = U.oneOf(b.status, Object.keys(orders.FLOW), 'الحالة');
  if (to === 'confirmed') throw bad('استخدم زر "تأكيد بعد المكالمة"');
  const o = await orders.transition(Number(req.params.id), to, { actor: actor(req), note: U.str(b.note, { max: 300 }), reason: U.str(b.reason, { max: 200 }) });
  await audit(req, 'order.status', 'order', o.id, `${o.code} → ${to}`);
  res.json({ order: o });
}));
router.post('/orders/:id/payment-received', asyncH(async (req, res) => {
  const o = await orders.markPaid(Number(req.params.id), actor(req));
  await audit(req, 'order.paid', 'order', o.id, o.code);
  res.json({ order: o });
}));
router.patch('/orders/:id', asyncH(async (req, res) => {
  const o = await orders.editOrder(Number(req.params.id), req.body || {}, actor(req));
  await audit(req, 'order.edit', 'order', o.id, o.code);
  res.json({ order: o });
}));
router.post('/orders/:id/call', asyncH(async (req, res) => {
  const b = req.body || {};
  const o = await orders.logCall(Number(req.params.id), { result: U.oneOf(b.result, ['no_answer', 'spoke'], 'النتيجة'), note: U.str(b.note, { max: 200 }) }, actor(req));
  res.json({ order: o });
}));

module.exports = router;
