'use strict';
const db = require('../db');
const { bad, roundMoney } = require('../lib/util');

const activeNow = (r, now) => (!r.discount_starts || r.discount_starts <= now) && (!r.discount_ends || r.discount_ends >= now);

function rule(src, now) {
  if (!src || !src.discount_type || !(src.discount_value > 0)) return null;
  if (!activeNow(src, now)) return null;
  return { type: src.discount_type, value: src.discount_value, label: src.discount_label || null };
}
function applyRule(base, r) {
  if (!r) return base;
  const v = r.type === 'percent' ? base * (1 - Math.min(r.value, 100) / 100) : base - r.value;
  return Math.max(0, roundMoney(v));
}
// أفضل خصم بين خصم الصنف وخصم التصنيف (لا يتراكمان)
function bestPrice(base, rules) {
  let best = { price: base, label: null };
  for (const r of rules) {
    if (!r) continue;
    const p = applyRule(base, r);
    if (p < best.price) best = { price: p, label: r.label || (r.type === 'percent' ? `خصم ${r.value}%` : `خصم ${r.value} ج`) };
  }
  return best;
}

async function loadMenu({ admin = false, now = db.now() } = {}) {
  const cats = await db.query(`SELECT * FROM categories ${admin ? '' : 'WHERE is_active = 1'} ORDER BY sort_order, id`);
  const items = await db.query(`SELECT * FROM menu_items ORDER BY sort_order, id`);
  const variants = await db.query('SELECT * FROM item_variants ORDER BY sort_order, id');
  const extras = await db.query('SELECT * FROM item_extras ORDER BY sort_order, id');
  const vByItem = new Map(), eByItem = new Map();
  for (const v of variants) { if (!admin && !v.is_available) continue; (vByItem.get(v.item_id) || vByItem.set(v.item_id, []).get(v.item_id)).push(v); }
  for (const e of extras) { if (!admin && !e.is_available) continue; (eByItem.get(e.item_id) || eByItem.set(e.item_id, []).get(e.item_id)).push(e); }
  const itemsByCat = new Map();
  for (const it of items) (itemsByCat.get(it.category_id) || itemsByCat.set(it.category_id, []).get(it.category_id)).push(it);

  return cats.map((c) => {
    const crule = rule(c, now);
    const list = (itemsByCat.get(c.id) || []).map((it) => {
      const rules = [rule(it, now), crule];
      const vs = (vByItem.get(it.id) || []).map((v) => {
        const b = bestPrice(v.price, rules);
        return { id: v.id, name: v.name, original: v.price, price: b.price, sort_order: v.sort_order, is_available: v.is_available };
      });
      const base = it.base_price != null ? bestPrice(it.base_price, rules) : null;
      const prices = vs.length ? vs.map((v) => v.price) : base ? [base.price] : [];
      const origs = vs.length ? vs.map((v) => v.original) : base ? [it.base_price] : [];
      const minIdx = prices.length ? prices.indexOf(Math.min(...prices)) : -1;
      const out = {
        id: it.id, category_id: it.category_id, name: it.name, description: it.description, image_url: it.image_url,
        is_available: it.is_available, is_featured: it.is_featured, prep_minutes: it.prep_minutes, sort_order: it.sort_order,
        variants: vs, base_price: base ? { original: it.base_price, price: base.price } : null,
        price_from: prices.length ? Math.min(...prices) : null,
        original_from: minIdx >= 0 ? origs[minIdx] : null,
        on_sale: prices.some((p, i) => p < origs[i]),
        sale_label: [base, ...vs.map((v) => bestPrice(v.original, rules))].map((x) => x && x.label).find(Boolean) || null,
        extras: (eByItem.get(it.id) || []).map((e) => ({ id: e.id, name: e.name, price: e.price, is_available: e.is_available })),
      };
      if (admin) Object.assign(out, { raw_base_price: it.base_price, discount_type: it.discount_type, discount_value: it.discount_value, discount_starts: it.discount_starts, discount_ends: it.discount_ends, discount_label: it.discount_label });
      return out;
    }).filter((it) => admin || it.is_available || true);
    const cat = { id: c.id, name: c.name, slug: c.slug, description: c.description, image_url: c.image_url, sort_order: c.sort_order, is_active: c.is_active, items: list, sale_label: crule ? (crule.label || (crule.type === 'percent' ? `خصم ${crule.value}%` : `خصم ${crule.value} ج`)) : null };
    if (admin) Object.assign(cat, { discount_type: c.discount_type, discount_value: c.discount_value, discount_starts: c.discount_starts, discount_ends: c.discount_ends, discount_label: c.discount_label });
    return cat;
  });
}

// ---- تسعير السلة (دايمًا من السيرفر) ----
async function validateCoupon(code, net, { now = db.now() } = {}) {
  const c = String(code || '').trim().toUpperCase();
  if (!c) return null;
  const rows = await db.query('SELECT * FROM coupons WHERE code = ?', [c]);
  const cp = rows[0];
  if (!cp || !cp.is_active) throw bad('كود الخصم غير صحيح');
  if (cp.starts_at && cp.starts_at > now) throw bad('كود الخصم لم يبدأ بعد');
  if (cp.ends_at && cp.ends_at < now) throw bad('انتهت صلاحية كود الخصم');
  if (cp.max_uses != null && cp.used_count >= cp.max_uses) throw bad('تم استهلاك كود الخصم بالكامل');
  if (net < cp.min_order) throw bad(`الحد الأدنى لاستخدام الكود ${cp.min_order} ج`);
  let d = cp.type === 'percent' ? net * cp.value / 100 : cp.value;
  if (cp.max_discount != null) d = Math.min(d, cp.max_discount);
  d = Math.min(roundMoney(d), net);
  return { code: cp.code, id: cp.id, discount: d, description: cp.description };
}

async function quote({ lines, coupon }) {
  if (!Array.isArray(lines) || !lines.length) throw bad('السلة فاضية');
  if (lines.length > 40) throw bad('عدد الأصناف كبير جدًا');
  const menu = await loadMenu();
  const items = new Map();
  for (const c of menu) for (const it of c.items) items.set(it.id, it);
  const out = [];
  for (const l of lines) {
    const it = items.get(Number(l.itemId));
    if (!it) throw bad('أحد الأصناف لم يعد متاحًا في المنيو');
    if (!it.is_available) throw bad(`"${it.name}" غير متاح حاليًا`);
    const qty = Number(l.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) throw bad('الكمية غير صالحة');
    let unit_original, unit_price, variant_name = null, variant_id = null;
    if (it.variants.length) {
      const v = it.variants.find((x) => x.id === Number(l.variantId));
      if (!v) throw bad(`اختر الحجم لـ "${it.name}"`);
      unit_original = v.original; unit_price = v.price; variant_name = v.name; variant_id = v.id;
    } else if (it.base_price) {
      unit_original = it.base_price.original; unit_price = it.base_price.price;
    } else throw bad(`"${it.name}" ليس له سعر`);
    const extras = [];
    for (const id of l.extraIds || []) {
      const e = it.extras.find((x) => x.id === Number(id));
      if (!e) throw bad('إضافة غير متاحة');
      extras.push({ id: e.id, name: e.name, price: e.price });
    }
    const exTotal = extras.reduce((s, e) => s + e.price, 0);
    const note = l.note ? String(l.note).slice(0, 200) : null;
    out.push({
      item_id: it.id, name: it.name, image_url: it.image_url, variant_id, variant_name, extras, qty, note,
      unit_original: unit_original + exTotal, unit_price: unit_price + exTotal, line_total: (unit_price + exTotal) * qty,
      prep_minutes: it.prep_minutes,
    });
  }
  const subtotal = out.reduce((s, l) => s + l.unit_original * l.qty, 0);
  const items_discount = out.reduce((s, l) => s + (l.unit_original - l.unit_price) * l.qty, 0);
  const net = subtotal - items_discount;
  let cp = null;
  if (coupon) cp = await validateCoupon(coupon, net);
  const coupon_discount = cp ? cp.discount : 0;
  return { lines: out, subtotal, items_discount, coupon_code: cp ? cp.code : null, coupon_id: cp ? cp.id : null, coupon_discount, total: net - coupon_discount };
}

module.exports = { loadMenu, quote, validateCoupon };
