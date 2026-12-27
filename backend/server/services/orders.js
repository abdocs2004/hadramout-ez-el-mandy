'use strict';
const db = require('../db');
const settings = require('./settings');
const { quote } = require('./menu');
const { T, statusTemplate } = require('./emailTemplates');
const { sendMail } = require('./mailer');
const sse = require('../lib/sse');
const config = require('../config');
const { HttpError, bad, str, text, num, normalizePhone, roundMoney } = require('../lib/util');

// الانتقالات المسموحة بين الحالات
const FLOW = {
  new: ['confirmed', 'cancelled', 'rejected', 'no_answer'],
  no_answer: ['new', 'confirmed', 'cancelled', 'rejected'],
  confirmed: ['preparing', 'cancelled'],
  preparing: ['out_for_delivery', 'ready_for_pickup', 'cancelled'],
  out_for_delivery: ['completed', 'cancelled'],
  ready_for_pickup: ['completed', 'cancelled'],
  completed: [], cancelled: [], rejected: [],
};
const FINAL = new Set(['completed', 'cancelled', 'rejected']);

async function fullOrder(idOrCode) {
  const rows = typeof idOrCode === 'number' || /^\d+$/.test(String(idOrCode))
    ? await db.query('SELECT * FROM orders WHERE id = ?', [Number(idOrCode)])
    : await db.query('SELECT * FROM orders WHERE code = ?', [String(idOrCode).toUpperCase()]);
  const o = rows[0];
  if (!o) return null;
  const items = await db.query('SELECT * FROM order_items WHERE order_id = ? ORDER BY id', [o.id]);
  const events = await db.query('SELECT * FROM order_events WHERE order_id = ? ORDER BY id', [o.id]);
  o.items = items.map((i) => ({ ...i, extras: i.extras_json ? JSON.parse(i.extras_json) : [] }));
  o.address = o.address_json ? JSON.parse(o.address_json) : {};
  o.events = events;
  return o;
}

async function addEvent(conn, orderId, { status, payment_status, note, actor }) {
  await conn.run('INSERT INTO order_events (order_id, status, payment_status, note, actor, created_at) VALUES (?,?,?,?,?,?)',
    [orderId, status || null, payment_status || null, note || null, actor || null, db.now()]);
}

function computeTotal(o) {
  const net = o.subtotal - o.items_discount - o.coupon_discount;
  return Math.max(0, roundMoney(net + (o.delivery_fee || 0) + (o.adjustment || 0)));
}

// ---------- إنشاء طلب ----------
async function createOrder(user, body) {
  const s = await settings.getAll();
  if (!s.accepting_orders) throw new HttpError(503, s.closed_message || 'الطلبات متوقفة مؤقتًا');
  const type = body.type;
  if (!['delivery', 'pickup'].includes(type)) throw bad('اختر توصيل أو استلام من الفرع');
  const payment_method = body.paymentMethod;
  if (!['cash', 'instapay'].includes(payment_method)) throw bad('اختر طريقة الدفع');
  const name = str(body.name, { required: true, max: 120, name: 'الاسم' });
  const phone = normalizePhone(body.phone);
  if (!phone) throw bad('رقم الموبايل غير صحيح (مثال: 01012345678)');
  const notes = text(body.notes, { max: 500 });

  let address = null;
  if (type === 'delivery') {
    const a = body.address || {};
    address = {
      neighborhood: str(a.neighborhood, { max: 120 }),
      street: str(a.street, { required: true, max: 200, name: 'اسم الشارع' }),
      building: str(a.building, { required: true, max: 60, name: 'رقم العمارة' }),
      floor: str(a.floor, { max: 20 }), apartment: str(a.apartment, { max: 20 }),
      landmark: str(a.landmark, { max: 200 }),
      lat: a.lat != null && a.lat !== '' ? num(a.lat, { min: -90, max: 90 }) : null,
      lng: a.lng != null && a.lng !== '' ? num(a.lng, { min: -180, max: 180 }) : null,
    };
  }
  const q = await quote({ lines: body.lines, coupon: body.coupon });
  if (type === 'delivery' && s.min_order > 0 && q.total < s.min_order) throw bad(`الحد الأدنى لطلب التوصيل ${s.min_order} ج`);

  const status = 'new';
  const payment_status = payment_method === 'instapay' ? 'awaiting' : 'unpaid';
  const t = db.now();
  const orderId = await db.tx(async (c) => {
    const r = await c.run(`INSERT INTO orders (user_id, customer_name, phone, email, type, payment_method, status, payment_status, subtotal, items_discount,
      coupon_code, coupon_discount, delivery_fee, adjustment, total, address_json, notes, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [user.id, name, phone, user.email, type, payment_method, status, payment_status, q.subtotal, q.items_discount,
        q.coupon_code, q.coupon_discount, type === 'pickup' ? 0 : null, 0, q.total, address ? JSON.stringify(address) : null, notes, t, t]);
    const id = r.insertId;
    await c.run('UPDATE orders SET code = ? WHERE id = ?', [`HZ${1000 + id}`, id]);
    for (const l of q.lines) {
      await c.run(`INSERT INTO order_items (order_id, item_id, name, variant_name, extras_json, unit_original, unit_price, qty, note, line_total) VALUES (?,?,?,?,?,?,?,?,?,?)`,
        [id, l.item_id, l.name, l.variant_name, l.extras.length ? JSON.stringify(l.extras) : null, l.unit_original, l.unit_price, l.qty, l.note, l.line_total]);
    }
    if (q.coupon_id) await c.run('UPDATE coupons SET used_count = used_count + 1 WHERE id = ?', [q.coupon_id]);
    await addEvent(c, id, { status, payment_status, note: 'تم إنشاء الطلب من الموقع', actor: name });
    return id;
  });
  const order = await fullOrder(orderId);
  sendMail(T.order_received(order), order.email, 'order_received');
  sendMail(T.admin_new_order(order), config.notifyEmail, 'admin_new_order');
  sse.broadcast('order', { kind: 'new', id: order.id, code: order.code, total: order.total, name: order.customer_name });
  return order;
}

// ---------- تغيير الحالة (أساسي) ----------
async function transition(orderId, to, { actor, note, reason, notify = true } = {}) {
  const o = await fullOrder(Number(orderId));
  if (!o) throw new HttpError(404, 'الطلب غير موجود');
  if (!(FLOW[o.status] || []).includes(to)) throw bad(`لا يمكن الانتقال من "${o.status}" إلى "${to}"`);
  if (to === 'confirmed' && o.type === 'delivery' && o.delivery_fee == null) throw bad('حدد رسوم التوصيل قبل التأكيد');
  if (to === 'preparing' && o.payment_method === 'instapay' && o.payment_status !== 'paid') throw bad('لازم تأكيد استلام الدفع (InstaPay) قبل بدء التجهيز');
  if (to === 'out_for_delivery' && o.type !== 'delivery') throw bad('هذا الطلب استلام من الفرع');
  if (to === 'ready_for_pickup' && o.type !== 'pickup') throw bad('هذا الطلب توصيل');
  const t = db.now();
  const sets = ['status = ?', 'updated_at = ?'];
  const params = [to, t];
  let payment_status = null;
  if (to === 'confirmed') { sets.push('confirmed_at = ?'); params.push(t); }
  if (to === 'completed') {
    sets.push('completed_at = ?'); params.push(t);
    if (o.payment_status !== 'paid') { sets.push("payment_status = 'paid'"); payment_status = 'paid'; }
  }
  if (to === 'cancelled' || to === 'rejected') { sets.push('cancel_reason = ?'); params.push(reason || null); }
  await db.tx(async (c) => {
    await c.run(`UPDATE orders SET ${sets.join(', ')} WHERE id = ?`, [...params, o.id]);
    await addEvent(c, o.id, { status: to, payment_status, note: note || reason, actor });
  });
  const updated = await fullOrder(o.id);
  if (notify) await notifyStatus(updated, to, { reason });
  sse.broadcast('order', { kind: 'status', id: o.id, code: o.code, status: to });
  return updated;
}

async function notifyStatus(o, to, { reason, byCustomer } = {}) {
  if (statusTemplate[to]) return sendMail(T[statusTemplate[to]](o), o.email, statusTemplate[to]);
  if (to === 'cancelled' || to === 'rejected') {
    if (byCustomer) return sendMail(T.admin_order_cancelled(o), config.notifyEmail, 'admin_order_cancelled');
    return sendMail(T.order_cancelled(o, { byRestaurant: true, reason }), o.email, 'order_cancelled');
  }
}

// ---------- تأكيد الطلب بعد المكالمة ----------
async function confirmOrder(orderId, { deliveryFee, adjustment, adjustmentNote, adminNote, etaMinutes, paymentReceived, startPreparing }, actor) {
  const o = await fullOrder(Number(orderId));
  if (!o) throw new HttpError(404, 'الطلب غير موجود');
  if (!['new', 'no_answer'].includes(o.status)) throw bad('الطلب تم تأكيده بالفعل أو تم إغلاقه');
  let fee = o.delivery_fee;
  if (o.type === 'delivery') {
    fee = num(deliveryFee, { min: 0, max: 5000, required: true, name: 'رسوم التوصيل' });
  } else fee = 0;
  const adj = adjustment ? num(adjustment, { min: -100000, max: 100000, name: 'التعديل' }) : 0;
  const eta = etaMinutes ? num(etaMinutes, { min: 1, max: 600, int: true, name: 'الوقت المتوقع' }) : null;
  const pay = !!paymentReceived;
  if (pay && o.payment_method !== 'instapay') throw bad('تأكيد الدفع المسبق خاص بطلبات InstaPay');
  if (startPreparing && o.payment_method === 'instapay' && !pay) throw bad('لا يمكن بدء التجهيز قبل استلام الدفع');
  const merged = { ...o, delivery_fee: fee, adjustment: adj };
  const total = computeTotal(merged);
  const t = db.now();
  await db.tx(async (c) => {
    await c.run(`UPDATE orders SET delivery_fee = ?, adjustment = ?, adjustment_note = ?, total = ?, admin_note = ?, eta_minutes = ?, payment_status = ?, updated_at = ? WHERE id = ?`,
      [fee, adj, adj ? str(adjustmentNote, { max: 200 }) : null, total, text(adminNote, { max: 500 }) || o.admin_note, eta, pay ? 'paid' : o.payment_status, t, o.id]);
    await addEvent(c, o.id, { note: `تفاصيل بعد المكالمة: توصيل ${fee} ج، الإجمالي ${total} ج`, actor });
  });
  let updated = await transition(o.id, 'confirmed', { actor, note: 'تم تأكيد الطلب بعد المكالمة', notify: false });
  if (pay) await db.run('INSERT INTO order_events (order_id, payment_status, note, actor, created_at) VALUES (?,?,?,?,?)', [o.id, 'paid', 'تم استلام الدفع (InstaPay)', actor, db.now()]);
  if (startPreparing) {
    updated = await transition(o.id, 'preparing', { actor, notify: false });
    await sendMail(pay ? T.order_paid(updated) : T.order_preparing(updated), updated.email, pay ? 'order_paid' : 'order_preparing');
  } else {
    await sendMail(T.order_confirmed(updated), updated.email, 'order_confirmed');
  }
  sse.broadcast('order', { kind: 'status', id: o.id, code: o.code, status: updated.status });
  return fullOrder(o.id);
}

// ---------- تأكيد استلام الدفع لاحقًا ----------
async function markPaid(orderId, actor) {
  const o = await fullOrder(Number(orderId));
  if (!o) throw new HttpError(404, 'الطلب غير موجود');
  if (o.payment_status === 'paid') throw bad('تم تسجيل الدفع بالفعل');
  if (FINAL.has(o.status)) throw bad('الطلب مغلق');
  if (o.status === 'new' || o.status === 'no_answer') throw bad('أكّد الطلب أولًا بعد المكالمة');
  await db.tx(async (c) => {
    await c.run("UPDATE orders SET payment_status = 'paid', updated_at = ? WHERE id = ?", [db.now(), o.id]);
    await addEvent(c, o.id, { payment_status: 'paid', note: 'تم تسجيل استلام الدفع', actor });
  });
  let updated = await fullOrder(o.id);
  if (updated.status === 'confirmed' && updated.payment_method === 'instapay') {
    updated = await transition(o.id, 'preparing', { actor, notify: false });
    await sendMail(T.order_paid(updated), updated.email, 'order_paid');
  }
  sse.broadcast('order', { kind: 'status', id: o.id, code: o.code, status: updated.status });
  return updated;
}

// ---------- تعديل بيانات الطلب (رسوم/تعديل/ملاحظات) ----------
async function editOrder(orderId, { deliveryFee, adjustment, adjustmentNote, adminNote, etaMinutes }, actor) {
  const o = await fullOrder(Number(orderId));
  if (!o) throw new HttpError(404, 'الطلب غير موجود');
  if (FINAL.has(o.status)) throw bad('الطلب مغلق');
  const fee = deliveryFee !== undefined && o.type === 'delivery' ? num(deliveryFee, { min: 0, max: 5000, required: true, name: 'رسوم التوصيل' }) : o.delivery_fee;
  const adj = adjustment !== undefined ? (adjustment === '' || adjustment === null ? 0 : num(adjustment, { min: -100000, max: 100000, name: 'التعديل' })) : o.adjustment;
  const total = computeTotal({ ...o, delivery_fee: fee, adjustment: adj });
  const priceChanged = total !== o.total;
  await db.tx(async (c) => {
    await c.run('UPDATE orders SET delivery_fee = ?, adjustment = ?, adjustment_note = ?, total = ?, admin_note = ?, eta_minutes = ?, updated_at = ? WHERE id = ?',
      [fee, adj, adjustmentNote !== undefined ? str(adjustmentNote, { max: 200 }) : o.adjustment_note, total,
        adminNote !== undefined ? text(adminNote, { max: 500 }) : o.admin_note,
        etaMinutes !== undefined ? (etaMinutes ? num(etaMinutes, { min: 1, max: 600, int: true }) : null) : o.eta_minutes, db.now(), o.id]);
    await addEvent(c, o.id, { note: priceChanged ? `تعديل السعر: ${o.total} ← ${total} ج` : 'تعديل بيانات الطلب', actor });
  });
  const updated = await fullOrder(o.id);
  if (priceChanged && !['new', 'no_answer'].includes(updated.status)) sendMail(T.order_updated(updated), updated.email, 'order_updated');
  sse.broadcast('order', { kind: 'edit', id: o.id });
  return updated;
}

async function logCall(orderId, { result, note }, actor) {
  const o = await fullOrder(Number(orderId));
  if (!o) throw new HttpError(404, 'الطلب غير موجود');
  const label = result === 'no_answer' ? 'لم يرد' : 'تم التواصل';
  await db.tx(async (c) => {
    await c.run('UPDATE orders SET call_attempts = call_attempts + 1, updated_at = ? WHERE id = ?', [db.now(), o.id]);
    await addEvent(c, o.id, { note: `محاولة اتصال: ${label}${note ? ' — ' + note : ''}`, actor });
  });
  if (result === 'no_answer' && o.status === 'new') return transition(o.id, 'no_answer', { actor, note: 'العميل لم يرد على المكالمة', notify: false });
  return fullOrder(o.id);
}

// ---------- العميل يلغي (فقط قبل التأكيد) ----------
async function customerCancel(user, code) {
  const o = await fullOrder(code);
  if (!o || o.user_id !== user.id) throw new HttpError(404, 'الطلب غير موجود');
  if (!['new', 'no_answer'].includes(o.status)) throw bad('لا يمكن إلغاء الطلب بعد تأكيده، كلم المطعم على 01039694806');
  const updated = await transition(o.id, 'cancelled', { actor: user.name, reason: 'ألغاه العميل', notify: false });
  await notifyStatus(updated, 'cancelled', { byCustomer: true });
  return updated;
}

module.exports = { FLOW, FINAL, fullOrder, createOrder, transition, confirmOrder, markPaid, editOrder, logCall, customerCancel, computeTotal };
