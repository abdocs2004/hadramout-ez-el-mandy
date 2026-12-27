'use strict';
const express = require('express');
const db = require('../db');
const settings = require('../services/settings');
const { loadMenu, quote } = require('../services/menu');
const orders = require('../services/orders');
const { T } = require('../services/emailTemplates');
const { sendMail } = require('../services/mailer');
const config = require('../config');
const { rateLimit } = require('../lib/security');
const { requireAuth } = require('../middleware/auth');
const U = require('../lib/util');
const { asyncH, bad, HttpError } = U;

const router = express.Router();
const pubLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 20 });

router.get('/health', (req, res) => res.json({ ok: true, time: db.now() }));
router.get('/settings', asyncH(async (req, res) => res.json(await settings.getAll())));

router.get('/menu', asyncH(async (req, res) => {
  const cats = await loadMenu();
  const banners = await db.query('SELECT * FROM banners WHERE is_active = 1 AND (starts_at IS NULL OR starts_at <= ?) AND (ends_at IS NULL OR ends_at >= ?) ORDER BY sort_order, id', [db.now(), db.now()]);
  res.json({ categories: cats.filter((c) => c.items.length), banners });
}));

router.get('/reviews', asyncH(async (req, res) => {
  res.json({ reviews: await db.query('SELECT id, author, rating, body, source, source_note, created_at FROM reviews WHERE is_published = 1 ORDER BY sort_order, id DESC LIMIT 50') });
}));

router.post('/quote', asyncH(async (req, res) => {
  const q = await quote({ lines: (req.body || {}).lines, coupon: (req.body || {}).coupon });
  const s = await settings.getAll();
  res.json({ ...q, min_order: s.min_order, accepting_orders: s.accepting_orders });
}));

router.post('/contact', pubLimiter, asyncH(async (req, res) => {
  const b = req.body || {};
  const name = U.str(b.name, { required: true, max: 120, name: 'الاسم' });
  const message = U.text(b.message, { required: true, max: 2000, name: 'الرسالة' });
  const email = b.email ? String(b.email).trim().toLowerCase() : null;
  if (email && !U.isEmail(email)) throw bad('البريد غير صحيح');
  const phone = b.phone ? U.normalizePhone(b.phone) : null;
  if (b.phone && !phone) throw bad('رقم الموبايل غير صحيح');
  if (!email && !phone) throw bad('اكتب بريدك أو رقم موبايلك عشان نرد عليك');
  const r = await db.run('INSERT INTO contact_messages (name, phone, email, message, created_at) VALUES (?,?,?,?,?)', [name, phone, email, message, db.now()]);
  sendMail(T.admin_new_contact({ name, phone, email, message }), config.notifyEmail, 'admin_new_contact');
  if (email) sendMail(T.contact_autoreply({ name }), email, 'contact_autoreply');
  res.status(201).json({ id: r.insertId });
}));

// ---------- الحجوزات ----------
router.post('/reservations', pubLimiter, asyncH(async (req, res) => {
  const b = req.body || {};
  const type = U.oneOf(b.type, ['table', 'birthday', 'event'], 'نوع الحجز');
  const name = U.str(b.name || (req.user && req.user.name), { required: true, max: 120, name: 'الاسم' });
  const phone = U.normalizePhone(b.phone || (req.user && req.user.phone));
  if (!phone) throw bad('رقم الموبايل غير صحيح');
  const email = b.email ? String(b.email).trim().toLowerCase() : (req.user ? req.user.email : null);
  if (email && !U.isEmail(email)) throw bad('البريد غير صحيح');
  const date = String(b.date || '');
  const time = String(b.time || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(new Date(date))) throw bad('اختر تاريخ الحجز');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw bad('اختر وقت الحجز');
  const today = new Date(Date.now() + 2 * 3600e3).toISOString().slice(0, 10); // توقيت القاهرة تقريبًا
  if (date < today) throw bad('لا يمكن الحجز في تاريخ سابق');
  const guests = U.num(b.guests, { min: 1, max: 500, int: true, required: true, name: 'عدد الأفراد' });
  const occasion = type === 'table' ? null : U.str(b.occasionName, { max: 120 });
  const notes = U.text(b.notes, { max: 600 });
  const r = await db.run('INSERT INTO reservations (user_id, type, name, phone, email, res_date, res_time, guests, occasion_name, notes, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
    [req.user ? req.user.id : null, type, name, phone, email, date, time, guests, occasion, notes, 'new', db.now()]);
  const row = (await db.query('SELECT * FROM reservations WHERE id = ?', [r.insertId]))[0];
  if (email) sendMail(T.reservation_received(row), email, 'reservation_received');
  sendMail(T.admin_new_reservation(row), config.notifyEmail, 'admin_new_reservation');
  require('../lib/sse').broadcast('reservation', { id: row.id, name: row.name });
  res.status(201).json({ id: row.id });
}));
router.get('/my/reservations', requireAuth, asyncH(async (req, res) => {
  res.json({ reservations: await db.query('SELECT * FROM reservations WHERE user_id = ? ORDER BY id DESC LIMIT 50', [req.user.id]) });
}));

// ---------- طلبات العميل ----------
router.post('/orders', requireAuth, rateLimit({ windowMs: 10 * 60 * 1000, max: 8, message: 'عدد كبير من الطلبات، حاول لاحقًا أو اتصل بالمطعم' }), asyncH(async (req, res) => {
  const o = await orders.createOrder(req.user, req.body || {});
  res.status(201).json({ order: o });
}));
router.get('/orders', requireAuth, asyncH(async (req, res) => {
  const rows = await db.query('SELECT id, code, type, status, payment_status, payment_method, total, delivery_fee, created_at FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 100', [req.user.id]);
  res.json({ orders: rows });
}));
router.get('/orders/:code', requireAuth, asyncH(async (req, res) => {
  const o = await orders.fullOrder(req.params.code);
  if (!o || (o.user_id !== req.user.id && req.user.role !== 'admin')) throw new HttpError(404, 'الطلب غير موجود');
  const hasReview = (await db.query('SELECT id FROM reviews WHERE order_id = ?', [o.id])).length > 0;
  res.json({ order: o, has_review: hasReview });
}));
router.post('/orders/:code/cancel', requireAuth, asyncH(async (req, res) => {
  res.json({ order: await orders.customerCancel(req.user, req.params.code) });
}));
router.post('/orders/:code/review', requireAuth, rateLimit({ windowMs: 3600e3, max: 10 }), asyncH(async (req, res) => {
  const o = await orders.fullOrder(req.params.code);
  if (!o || o.user_id !== req.user.id) throw new HttpError(404, 'الطلب غير موجود');
  if (o.status !== 'completed') throw bad('تقدر تقيّم بعد استلام الطلب');
  if ((await db.query('SELECT id FROM reviews WHERE order_id = ?', [o.id])).length) throw bad('قيّمت هذا الطلب من قبل');
  const rating = U.num((req.body || {}).rating, { min: 1, max: 5, int: true, required: true, name: 'التقييم' });
  const body = U.text((req.body || {}).body, { max: 800 });
  await db.run('INSERT INTO reviews (user_id, order_id, author, rating, body, source, is_published, created_at) VALUES (?,?,?,?,?,?,?,?)', [req.user.id, o.id, req.user.name, rating, body, 'site', 0, db.now()]);
  sendMail(T.admin_new_review({ author: req.user.name, rating, body }), config.notifyEmail, 'admin_new_review');
  res.status(201).json({ ok: true });
}));

module.exports = router;
