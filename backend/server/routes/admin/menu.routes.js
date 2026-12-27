'use strict';
const express = require('express');
const db = require('../../db');
const { loadMenu } = require('../../services/menu');
const U = require('../../lib/util');
const { asyncH, bad, HttpError } = U;
const { audit } = require('./shared');

const router = express.Router();

// ---------- المنيو ----------
router.get('/menu', asyncH(async (req, res) => res.json({ categories: await loadMenu({ admin: true }) })));

function discountFields(b) {
  const type = b.discount_type ? U.oneOf(b.discount_type, ['percent', 'amount'], 'نوع الخصم') : null;
  if (!type) return [null, null, null, null, null];
  const value = U.num(b.discount_value, { min: 0.01, max: type === 'percent' ? 100 : 100000, required: true, name: 'قيمة الخصم' });
  const s = U.dt(b.discount_starts), e = U.dt(b.discount_ends);
  if (s && e && e < s) throw bad('تاريخ نهاية الخصم قبل بدايته');
  return [type, value, s, e, U.str(b.discount_label, { max: 60 })];
}
async function uniqueSlug(base, ignoreId) {
  let slug = U.slugify(base), n = 1;
  for (;;) {
    const r = await db.query('SELECT id FROM categories WHERE slug = ?', [slug]);
    if (!r.length || r[0].id === ignoreId) return slug;
    slug = `${U.slugify(base)}-${++n}`;
  }
}
router.post('/categories', asyncH(async (req, res) => {
  const b = req.body || {};
  const name = U.str(b.name, { required: true, max: 120, name: 'اسم التصنيف' });
  const mx = (await db.query('SELECT COALESCE(MAX(sort_order),0) AS m FROM categories'))[0].m;
  const r = await db.run('INSERT INTO categories (name, slug, description, image_url, sort_order, is_active, discount_type, discount_value, discount_starts, discount_ends, discount_label) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
    [name, await uniqueSlug(name), U.str(b.description, { max: 300 }), U.str(b.image_url, { max: 500 }), b.sort_order != null ? U.num(b.sort_order, { int: true }) : mx + 1, b.is_active === undefined ? 1 : U.bool(b.is_active), ...discountFields(b)]);
  await audit(req, 'category.create', 'category', r.insertId, name);
  res.status(201).json({ id: r.insertId });
}));
router.put('/categories/:id', asyncH(async (req, res) => {
  const id = Number(req.params.id), b = req.body || {};
  const c = (await db.query('SELECT * FROM categories WHERE id = ?', [id]))[0];
  if (!c) throw new HttpError(404, 'التصنيف غير موجود');
  const name = U.str(b.name, { required: true, max: 120, name: 'اسم التصنيف' });
  await db.run('UPDATE categories SET name=?, slug=?, description=?, image_url=?, sort_order=?, is_active=?, discount_type=?, discount_value=?, discount_starts=?, discount_ends=?, discount_label=? WHERE id=?',
    [name, name === c.name ? c.slug : await uniqueSlug(name, id), U.str(b.description, { max: 300 }), U.str(b.image_url, { max: 500 }), b.sort_order != null ? U.num(b.sort_order, { int: true }) : c.sort_order, U.bool(b.is_active), ...discountFields(b), id]);
  await audit(req, 'category.update', 'category', id, name);
  res.json({ ok: true });
}));
router.delete('/categories/:id', asyncH(async (req, res) => {
  const id = Number(req.params.id);
  const n = (await db.query('SELECT COUNT(*) AS n FROM menu_items WHERE category_id = ?', [id]))[0].n;
  if (n > 0 && req.query.force !== '1') throw bad(`التصنيف فيه ${n} صنف. احذف الأصناف أولًا أو أخفِ التصنيف.`);
  await db.run('DELETE FROM categories WHERE id = ?', [id]);
  await audit(req, 'category.delete', 'category', id);
  res.json({ ok: true });
}));

async function saveItem(req, id) {
  const b = req.body || {};
  const name = U.str(b.name, { required: true, max: 160, name: 'اسم الصنف' });
  const cat = (await db.query('SELECT id FROM categories WHERE id = ?', [Number(b.category_id)]))[0];
  if (!cat) throw bad('اختر التصنيف');
  const variants = (Array.isArray(b.variants) ? b.variants : []).filter((v) => v && String(v.name || '').trim());
  const extras = (Array.isArray(b.extras) ? b.extras : []).filter((v) => v && String(v.name || '').trim());
  if (variants.length > 12 || extras.length > 20) throw bad('عدد الأحجام أو الإضافات كبير');
  const base = variants.length ? null : U.num(b.base_price, { min: 0, max: 1000000, required: true, name: 'السعر' });
  const row = [Number(b.category_id), name, U.text(b.description, { max: 600 }), U.str(b.image_url, { max: 500 }), base, b.is_available === undefined ? 1 : U.bool(b.is_available), U.bool(b.is_featured),
    b.sort_order != null && b.sort_order !== '' ? U.num(b.sort_order, { int: true }) : 0, b.prep_minutes ? U.num(b.prep_minutes, { int: true, min: 1, max: 600 }) : null, ...discountFields(b)];
  return db.tx(async (c) => {
    if (!id) {
      const r = await c.run('INSERT INTO menu_items (category_id, name, description, image_url, base_price, is_available, is_featured, sort_order, prep_minutes, discount_type, discount_value, discount_starts, discount_ends, discount_label, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [...row, db.now()]);
      id = r.insertId;
    } else {
      const ex = await c.query('SELECT id FROM menu_items WHERE id = ?', [id]);
      if (!ex.length) throw new HttpError(404, 'الصنف غير موجود');
      await c.run('UPDATE menu_items SET category_id=?, name=?, description=?, image_url=?, base_price=?, is_available=?, is_featured=?, sort_order=?, prep_minutes=?, discount_type=?, discount_value=?, discount_starts=?, discount_ends=?, discount_label=? WHERE id=?', [...row, id]);
    }
    const sync = async (table, list, cols, mk) => {
      const have = (await c.query(`SELECT id FROM ${table} WHERE item_id = ?`, [id])).map((r) => r.id);
      const keep = new Set();
      let i = 0;
      for (const v of list) {
        const vals = mk(v, i++);
        if (v.id && have.includes(Number(v.id))) { await c.run(`UPDATE ${table} SET ${cols.map((k) => k + '=?').join(', ')} WHERE id = ?`, [...vals, Number(v.id)]); keep.add(Number(v.id)); }
        else { const r = await c.run(`INSERT INTO ${table} (item_id, ${cols.join(', ')}) VALUES (?, ${cols.map(() => '?').join(', ')})`, [id, ...vals]); keep.add(r.insertId); }
      }
      for (const old of have) if (!keep.has(old)) await c.run(`DELETE FROM ${table} WHERE id = ?`, [old]);
    };
    await sync('item_variants', variants, ['name', 'price', 'sort_order', 'is_available'], (v, i) => [U.str(v.name, { required: true, max: 100, name: 'اسم الحجم' }), U.num(v.price, { min: 0, max: 1000000, required: true, name: 'سعر الحجم' }), i, v.is_available === undefined ? 1 : U.bool(v.is_available)]);
    await sync('item_extras', extras, ['name', 'price', 'sort_order', 'is_available'], (v, i) => [U.str(v.name, { required: true, max: 100, name: 'اسم الإضافة' }), U.num(v.price || 0, { min: 0, max: 100000, name: 'سعر الإضافة' }), i, v.is_available === undefined ? 1 : U.bool(v.is_available)]);
    return id;
  });
}
router.post('/items', asyncH(async (req, res) => {
  const id = await saveItem(req, null);
  await audit(req, 'item.create', 'item', id, (req.body || {}).name);
  res.status(201).json({ id });
}));
router.put('/items/:id', asyncH(async (req, res) => {
  const id = await saveItem(req, Number(req.params.id));
  await audit(req, 'item.update', 'item', id, (req.body || {}).name);
  res.json({ id });
}));
router.patch('/items/:id/availability', asyncH(async (req, res) => {
  await db.run('UPDATE menu_items SET is_available = ? WHERE id = ?', [U.bool((req.body || {}).is_available), Number(req.params.id)]);
  res.json({ ok: true });
}));
router.delete('/items/:id', asyncH(async (req, res) => {
  await db.run('DELETE FROM menu_items WHERE id = ?', [Number(req.params.id)]);
  await audit(req, 'item.delete', 'item', Number(req.params.id));
  res.json({ ok: true });
}));
router.post('/reorder', asyncH(async (req, res) => {
  const { type, ids } = req.body || {};
  const table = { categories: 'categories', items: 'menu_items', banners: 'banners' }[type];
  if (!table || !Array.isArray(ids) || ids.length > 500) throw bad('طلب غير صالح');
  let i = 1;
  for (const id of ids) await db.run(`UPDATE ${table} SET sort_order = ? WHERE id = ?`, [i++, Number(id)]);
  res.json({ ok: true });
}));

module.exports = router;
