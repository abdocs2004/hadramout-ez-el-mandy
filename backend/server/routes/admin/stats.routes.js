'use strict';
const express = require('express');
const U = require('../../lib/util');
const db = require('../../db');
const orders = require('../../services/orders');
const { T } = require('../../services/emailTemplates');
const { asyncH, bad, HttpError } = U;

const router = express.Router();

// ---------- الإحصائيات ----------
const CAIRO_SHIFT = 2 * 3600e3;
const dayKey = (utcStr) => new Date(new Date(utcStr.replace(' ', 'T') + 'Z').getTime() + CAIRO_SHIFT).toISOString().slice(0, 10);
router.get('/stats', asyncH(async (req, res) => {
  const todayKey = new Date(Date.now() + CAIRO_SHIFT).toISOString().slice(0, 10);
  const since = new Date(Date.now() - 15 * 86400e3).toISOString().slice(0, 19).replace('T', ' ');
  const recent = await db.query('SELECT id, status, total, created_at FROM orders WHERE created_at >= ?', [since]);
  const days = {};
  for (let i = 13; i >= 0; i--) days[new Date(Date.now() + CAIRO_SHIFT - i * 86400e3).toISOString().slice(0, 10)] = { orders: 0, revenue: 0 };
  let todayOrders = 0, todayRevenue = 0;
  for (const o of recent) {
    const k = dayKey(o.created_at);
    if (!['cancelled', 'rejected'].includes(o.status)) {
      if (days[k]) { days[k].orders++; days[k].revenue += o.total; }
      if (k === todayKey) { todayOrders++; todayRevenue += o.total; }
    }
  }
  const byStatus = {};
  for (const r of await db.query("SELECT status, COUNT(*) AS n FROM orders WHERE created_at >= ? GROUP BY status", [since])) byStatus[r.status] = r.n;
  const open = await db.query("SELECT status, COUNT(*) AS n FROM orders WHERE status NOT IN ('completed','cancelled','rejected') GROUP BY status");
  const top = await db.query(`SELECT oi.name, SUM(oi.qty) AS qty, SUM(oi.line_total) AS revenue FROM order_items oi JOIN orders o ON o.id = oi.order_id
    WHERE o.created_at >= ? AND o.status NOT IN ('cancelled','rejected') GROUP BY oi.name ORDER BY qty DESC LIMIT 8`, [new Date(Date.now() - 30 * 86400e3).toISOString().slice(0, 19).replace('T', ' ')]);
  const cnt = async (sql, p) => (await db.query(sql, p))[0].n;
  res.json({
    today: { orders: todayOrders, revenue: todayRevenue },
    open_by_status: Object.fromEntries(open.map((r) => [r.status, r.n])),
    pending_calls: open.filter((r) => ['new', 'no_answer'].includes(r.status)).reduce((s, r) => s + r.n, 0),
    by_status_14d: byStatus,
    daily: Object.entries(days).map(([date, v]) => ({ date, ...v })),
    top_items: top,
    customers: await cnt("SELECT COUNT(*) AS n FROM users WHERE role = 'customer'"),
    new_customers_7d: await cnt("SELECT COUNT(*) AS n FROM users WHERE role = 'customer' AND created_at >= ?", [new Date(Date.now() - 7 * 86400e3).toISOString().slice(0, 19).replace('T', ' ')]),
    new_reservations: await cnt("SELECT COUNT(*) AS n FROM reservations WHERE status = 'new'"),
    unread_messages: await cnt('SELECT COUNT(*) AS n FROM contact_messages WHERE is_read = 0'),
    pending_reviews: await cnt("SELECT COUNT(*) AS n FROM reviews WHERE is_published = 0 AND source = 'site'"),
  });
}));

module.exports = router;
