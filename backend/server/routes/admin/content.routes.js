'use strict';
const express = require('express');
const db = require('../../db');
const U = require('../../lib/util');
const { asyncH, bad, HttpError } = U;
const { audit } = require('./shared');

const router = express.Router();

// ---------- CRUD عام للجداول البسيطة ----------
function crud(path, table, { fields, order = 'id DESC', required = [], audit: auditName }) {
  router.get(path, asyncH(async (req, res) => res.json({ rows: await db.query(`SELECT * FROM ${table} ORDER BY ${order}`) })));
  const collect = (b, creating) => {
    const cols = [], vals = [];
    for (const [k, fn] of Object.entries(fields)) {
      if (b[k] === undefined && !(creating && required.includes(k))) continue;
      cols.push(k); vals.push(fn(b[k], b));
    }
    return { cols, vals };
  };
  router.post(path, asyncH(async (req, res) => {
    const { cols, vals } = collect(req.body || {}, true);
    for (const r of required) if (!cols.includes(r)) throw bad('بيانات ناقصة');
    if (fields.created_at && !cols.includes('created_at')) { cols.push('created_at'); vals.push(db.now()); }
    let r;
    try { r = await db.run(`INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, vals); }
    catch (e) { if (/duplicate|unique/i.test(e.message)) throw bad('القيمة مكررة'); throw e; }
    await audit(req, `${auditName}.create`, auditName, r.insertId);
    res.status(201).json({ id: r.insertId });
  }));
  router.put(`${path}/:id`, asyncH(async (req, res) => {
    const { cols, vals } = collect(req.body || {});
    if (!cols.length) throw bad('لا يوجد تغيير');
    try { await db.run(`UPDATE ${table} SET ${cols.map((c) => c + '=?').join(',')} WHERE id = ?`, [...vals, Number(req.params.id)]); }
    catch (e) { if (/duplicate|unique/i.test(e.message)) throw bad('القيمة مكررة'); throw e; }
    await audit(req, `${auditName}.update`, auditName, Number(req.params.id));
    res.json({ ok: true });
  }));
  router.delete(`${path}/:id`, asyncH(async (req, res) => {
    await db.run(`DELETE FROM ${table} WHERE id = ?`, [Number(req.params.id)]);
    await audit(req, `${auditName}.delete`, auditName, Number(req.params.id));
    res.json({ ok: true });
  }));
}
crud('/coupons', 'coupons', {
  audit: 'coupon', required: ['code', 'type', 'value'],
  fields: {
    code: (v) => U.str(v, { required: true, max: 40, name: 'الكود' }).toUpperCase().replace(/\s/g, ''),
    description: (v) => U.str(v, { max: 200 }),
    type: (v) => U.oneOf(v, ['percent', 'amount'], 'النوع'),
    value: (v, b) => U.num(v, { min: 0.01, max: b.type === 'percent' ? 100 : 100000, required: true, name: 'القيمة' }),
    min_order: (v) => U.num(v || 0, { min: 0, max: 1000000, name: 'الحد الأدنى' }),
    max_discount: (v) => (v ? U.num(v, { min: 1, max: 1000000 }) : null),
    starts_at: (v) => U.dt(v), ends_at: (v) => U.dt(v),
    max_uses: (v) => (v ? U.num(v, { min: 1, int: true }) : null),
    is_active: (v) => U.bool(v),
  },
});
crud('/banners', 'banners', {
  audit: 'banner', order: 'sort_order, id', required: ['title'],
  fields: {
    title: (v) => U.str(v, { required: true, max: 160, name: 'العنوان' }), subtitle: (v) => U.str(v, { max: 300 }),
    image_url: (v) => U.str(v, { max: 500 }), link_url: (v) => U.str(v, { max: 300 }), button_text: (v) => U.str(v, { max: 60 }),
    starts_at: (v) => U.dt(v), ends_at: (v) => U.dt(v),
    sort_order: (v) => (v === undefined || v === '' ? 0 : U.num(v, { int: true })), is_active: (v) => U.bool(v),
  },
});
crud('/reviews', 'reviews', {
  audit: 'review', order: 'is_published ASC, sort_order, id DESC', required: ['author', 'rating'],
  fields: {
    author: (v) => U.str(v, { required: true, max: 120, name: 'الاسم' }),
    rating: (v) => U.num(v, { min: 1, max: 5, int: true, required: true, name: 'التقييم' }),
    body: (v) => U.text(v, { max: 1500 }), source: (v) => U.oneOf(v || 'site', ['google', 'site', 'facebook'], 'المصدر'),
    source_note: (v) => U.str(v, { max: 60 }), is_published: (v) => U.bool(v),
    sort_order: (v) => (v === undefined || v === '' ? 0 : U.num(v, { int: true })),
    created_at: (v) => (v ? U.dt(v) : db.now()),
  },
});

module.exports = router;
