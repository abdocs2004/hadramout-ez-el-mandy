'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const { start, client } = require('./support/harness');

let S, admin;
const mails = () => S.mailer.outbox;
const lastMail = (to, subj) => [...mails()].reverse().find((m) => (!to || m.to === to) && (!subj || m.subject.includes(subj)));
const tokenFrom = (m) => (m.html.match(/token=([a-f0-9]{64})/) || [])[1];
async function newUser(email, phone = '01012345678') {
  const c = client(S.base);
  const r = await c.post('/api/auth/register', { name: 'أحمد علي', email, phone, password: 'Passw0rd1' });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  return c;
}
const line = (itemId, qty = 1, extra = {}) => ({ itemId, qty, ...extra });
async function itemByName(name) {
  const m = (await client(S.base).get('/api/menu')).data;
  for (const c of m.categories) for (const i of c.items) if (i.name === name) return i;
}

test.before(async () => {
  S = await start();
  admin = client(S.base);
  const r = await admin.post('/api/auth/login', { email: 'admin@test.local', password: 'Admin@12345' });
  assert.equal(r.status, 200);
});
test.after(async () => { await S.stop(); });

// ---------------- المنيو العام ----------------
test('المنيو: تصنيفات وأصناف حقيقية', async () => {
  const r = await client(S.base).get('/api/menu');
  assert.equal(r.status, 200);
  assert.equal(r.data.categories.length, 12);
  const fr = await itemByName('فرخة مشوي');
  assert.deepEqual(fr.variants.map((v) => [v.name, v.price]), [['ربع', 90], ['نص', 170], ['كاملة', 300]]);
  const sw = await itemByName('صنية المندي');
  assert.equal(sw.base_price.price, 1950);
});
test('الإعدادات العامة والتقييمات', async () => {
  const s = (await client(S.base).get('/api/settings')).data;
  assert.equal(s.delivery_area, 'حدائق أكتوبر');
  const r = (await client(S.base).get('/api/reviews')).data.reviews;
  assert.equal(r.length, 8);
  assert.ok(r.find((x) => x.author === 'Mohammed Abbas' && x.source_note === 'Local Guide'));
});

// ---------------- التسجيل والدخول ----------------
test('تسجيل مستخدم + تأكيد الإيميل + دخول', async () => {
  const c = await newUser('ali@test.local');
  const me = (await c.get('/api/auth/me')).data.user;
  assert.equal(me.email, 'ali@test.local'); assert.equal(me.email_verified, false);
  await new Promise((r) => setTimeout(r, 50));
  const m = lastMail('ali@test.local', 'أكّد بريدك');
  assert.ok(m, 'إيميل التفعيل لم يُرسل');
  assert.equal((await c.post('/api/auth/verify-email', { token: tokenFrom(m) })).status, 200);
  assert.equal((await c.get('/api/auth/me')).data.user.email_verified, true);
  assert.equal((await c.post('/api/auth/verify-email', { token: tokenFrom(m) })).status, 400, 'التوكن لا يُستخدم مرتين');
  await new Promise((r) => setTimeout(r, 50));
  assert.ok(lastMail('ali@test.local', 'تم تفعيل حسابك'));
  const c2 = client(S.base);
  assert.equal((await c2.post('/api/auth/login', { email: 'ali@test.local', password: 'bad' })).status, 401);
  assert.equal((await c2.post('/api/auth/login', { email: 'ali@test.local', password: 'Passw0rd1' })).status, 200);
});
test('التسجيل: رفض بيانات سيئة وتكرار الإيميل', async () => {
  const c = client(S.base);
  assert.equal((await c.post('/api/auth/register', { name: 'ا', email: 'x@y.co', phone: '01012345678', password: 'Passw0rd1' })).status, 400);
  assert.equal((await c.post('/api/auth/register', { name: 'أحمد', email: 'bad', phone: '01012345678', password: 'Passw0rd1' })).status, 400);
  assert.equal((await c.post('/api/auth/register', { name: 'أحمد', email: 'q@y.co', phone: '123', password: 'Passw0rd1' })).status, 400);
  assert.equal((await c.post('/api/auth/register', { name: 'أحمد', email: 'q@y.co', phone: '01012345678', password: '12345678' })).status, 400);
  await newUser('dup@test.local');
  assert.equal((await client(S.base).post('/api/auth/register', { name: 'أحمد', email: 'DUP@test.local', phone: '01012345678', password: 'Passw0rd1' })).status, 409);
});
test('استعادة كلمة المرور', async () => {
  await newUser('reset@test.local');
  const c = client(S.base);
  assert.equal((await c.post('/api/auth/forgot-password', { email: 'nobody@test.local' })).status, 200);
  assert.equal((await c.post('/api/auth/forgot-password', { email: 'reset@test.local' })).status, 200);
  await new Promise((r) => setTimeout(r, 50));
  const m = lastMail('reset@test.local', 'استعادة');
  assert.ok(m); assert.ok(!lastMail('nobody@test.local'));
  assert.equal((await c.post('/api/auth/reset-password', { token: tokenFrom(m), password: 'weak' })).status, 400);
  assert.equal((await c.post('/api/auth/reset-password', { token: tokenFrom(m), password: 'NewPass123' })).status, 200);
  assert.equal((await c.post('/api/auth/reset-password', { token: tokenFrom(m), password: 'Another123' })).status, 400);
  assert.equal((await c.post('/api/auth/login', { email: 'reset@test.local', password: 'NewPass123' })).status, 200);
});
test('جوجل OAuth: رابط البدء + callback بمحاكاة جوجل', async () => {
  const c = client(S.base);
  const start1 = await c.get('/api/auth/google?next=/menu');
  assert.equal(start1.status, 302);
  const loc = start1.headers.get('location');
  assert.match(loc, /accounts\.google\.com/); assert.match(loc, /client_id=test-google-id/);
  const state = new URL(loc).searchParams.get('state');
  const authRoutes = require('../server/routes/auth');
  authRoutes.deps.fetch = async (url) => ({ json: async () => (String(url).includes('token') ? { access_token: 'AT' } : { sub: 'g-1', email: 'Guser@gmail.com', email_verified: true, name: 'Google User', picture: 'http://p' }) });
  const bad = await c.get('/api/auth/google/callback?code=abc&state=wrong');
  assert.match(bad.headers.get('location'), /error=google_failed/);
  const s2 = await c.get('/api/auth/google?next=/menu'); const st2 = new URL(s2.headers.get('location')).searchParams.get('state');
  const ok = await c.get(`/api/auth/google/callback?code=abc&state=${st2}`);
  assert.equal(ok.headers.get('location'), '/menu');
  const me = (await c.get('/api/auth/me')).data.user;
  assert.equal(me.email, 'guser@gmail.com'); assert.equal(me.email_verified, true); assert.equal(me.has_password, false);
  assert.equal((await client(S.base).post('/api/auth/login', { email: 'guser@gmail.com', password: 'whatever1' })).status, 400);
});
test('صلاحيات: العميل لا يدخل الأدمن', async () => {
  const c = await newUser('plain@test.local');
  assert.equal((await c.get('/api/admin/stats')).status, 403);
  assert.equal((await client(S.base).get('/api/admin/stats')).status, 401);
  assert.equal((await client(S.base).post('/api/orders', {})).status, 401);
});
test('CSRF: رفض Origin غريب', async () => {
  const http = require('http');
  const u = new URL(S.base);
  const status = await new Promise((resolve) => {
    const rq = http.request({ host: u.hostname, port: u.port, path: '/api/auth/login', method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://evil.example' } }, (res) => { res.resume(); resolve(res.statusCode); });
    rq.end(JSON.stringify({ email: 'a@b.co', password: 'x' }));
  });
  assert.equal(status, 403);
});

// ---------------- العناوين ----------------
test('العناوين: إضافة وتعديل وحذف وافتراضي', async () => {
  const c = await newUser('addr@test.local');
  assert.equal((await c.post('/api/auth/addresses', { street: 'شارع 1', building: '' })).status, 400);
  const a1 = (await c.post('/api/auth/addresses', { label: 'البيت', street: 'شارع النخيل', building: '12', floor: '3', apartment: '8' })).data.id;
  const a2 = (await c.post('/api/auth/addresses', { label: 'الشغل', street: 'شارع 9', building: '4' })).data.id;
  let list = (await c.get('/api/auth/addresses')).data.addresses;
  assert.equal(list.length, 2); assert.equal(list.find((a) => a.id === a1).is_default, 1);
  await c.put('/api/auth/addresses/' + a2, { label: 'الشغل', street: 'شارع 9', building: '4', is_default: true });
  list = (await c.get('/api/auth/addresses')).data.addresses;
  assert.equal(list.find((a) => a.id === a2).is_default, 1); assert.equal(list.find((a) => a.id === a1).is_default, 0);
  await c.del('/api/auth/addresses/' + a1);
  assert.equal((await c.get('/api/auth/addresses')).data.addresses.length, 1);
});

// ---------------- التسعير والخصومات ----------------
test('سلة: تسعير من السيرفر ورفض التلاعب', async () => {
  const fr = await itemByName('فرخة مشوي');
  const c = client(S.base);
  const q = (await c.post('/api/quote', { lines: [line(fr.id, 2, { variantId: fr.variants[2].id })] })).data;
  assert.equal(q.total, 600);
  assert.equal((await c.post('/api/quote', { lines: [line(fr.id, 1)] })).status, 400, 'بدون حجم');
  assert.equal((await c.post('/api/quote', { lines: [line(fr.id, 0, { variantId: fr.variants[0].id })] })).status, 400);
  assert.equal((await c.post('/api/quote', { lines: [line(99999, 1)] })).status, 400);
  assert.equal((await c.post('/api/quote', { lines: [] })).status, 400);
});
test('خصم التصنيف + خصم الصنف + أفضل خصم لا يتراكم', async () => {
  const cat = (await admin.get('/api/admin/menu')).data.categories.find((x) => x.name === 'الصواني');
  const r = await admin.put('/api/admin/categories/' + cat.id, { name: 'الصواني', is_active: true, discount_type: 'percent', discount_value: 30, discount_label: 'خصم 30%' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const sw = await itemByName('صنية المندي');
  assert.equal(sw.base_price.price, 1365); assert.equal(sw.base_price.original, 1950); assert.equal(sw.on_sale, true);
  const q = (await client(S.base).post('/api/quote', { lines: [line(sw.id, 1)] })).data;
  assert.equal(q.subtotal, 1950); assert.equal(q.items_discount, 585); assert.equal(q.total, 1365);
  // خصم صنف أكبر
  const it = (await admin.get('/api/admin/menu')).data.categories.find((x) => x.id === cat.id).items.find((x) => x.id === sw.id);
  await admin.put('/api/admin/items/' + sw.id, { ...it, base_price: 1950, discount_type: 'percent', discount_value: 50 });
  assert.equal((await itemByName('صنية المندي')).base_price.price, 975);
  // خصم منتهي لا يُطبق
  await admin.put('/api/admin/items/' + sw.id, { ...it, base_price: 1950, discount_type: 'percent', discount_value: 50, discount_starts: '2020-01-01T00:00:00Z', discount_ends: '2020-02-01T00:00:00Z' });
  assert.equal((await itemByName('صنية المندي')).base_price.price, 1365, 'يرجع لخصم التصنيف');
  // إيقاف خصم التصنيف
  await admin.put('/api/admin/categories/' + cat.id, { name: 'الصواني', is_active: true });
  await admin.put('/api/admin/items/' + sw.id, { ...it, base_price: 1950 });
  assert.equal((await itemByName('صنية المندي')).base_price.price, 1950);
});
test('كوبونات: إنشاء وتحقق والحد الأدنى والاستهلاك', async () => {
  assert.equal((await admin.post('/api/admin/coupons', { code: 'ahlan10', type: 'percent', value: 10, min_order: 100, max_uses: 1 })).status, 201);
  const fr = await itemByName('فرخة مشوي');
  const lines = [line(fr.id, 1, { variantId: fr.variants[2].id })];
  const c = client(S.base);
  assert.equal((await c.post('/api/quote', { lines, coupon: 'nope' })).status, 400);
  const q = (await c.post('/api/quote', { lines, coupon: 'AHLAN10' })).data;
  assert.equal(q.coupon_discount, 30); assert.equal(q.total, 270);
  const small = [line(fr.id, 1, { variantId: fr.variants[0].id })];
  assert.equal((await c.post('/api/quote', { lines: small, coupon: 'AHLAN10' })).status, 400);
});

// ---------------- الطلبات ----------------
const addr = { street: 'شارع النخيل', building: '12', floor: '3', apartment: '8', landmark: 'جنب الصيدلية' };
test('طلب توصيل كاش: دورة كاملة بعد مكالمة المطعم', async () => {
  const cu = await newUser('cash@test.local', '01011112222');
  const fr = await itemByName('فرخة مشوي');
  const body = { type: 'delivery', paymentMethod: 'cash', name: 'أحمد علي', phone: '٠١٠١١١١٢٢٢٢', address: addr, lines: [line(fr.id, 2, { variantId: fr.variants[1].id })], notes: 'من غير بصل' };
  // طلب غير صالح
  assert.equal((await cu.post('/api/orders', { ...body, address: { street: 'x' } })).status, 400);
  assert.equal((await cu.post('/api/orders', { ...body, phone: '123' })).status, 400);
  const r = await cu.post('/api/orders', body);
  assert.equal(r.status, 201, JSON.stringify(r.data));
  const o = r.data.order;
  assert.match(o.code, /^HZ\d+$/); assert.equal(o.status, 'new'); assert.equal(o.payment_status, 'unpaid');
  assert.equal(o.delivery_fee, null); assert.equal(o.total, 340); assert.equal(o.phone, '01011112222');
  await new Promise((r2) => setTimeout(r2, 80));
  const m1 = lastMail('cash@test.local', 'استلمنا طلبك');
  assert.ok(m1 && m1.html.includes('تُحدد بعد مكالمة المطعم') && m1.html.includes('الإجمالي المبدئي'));
  assert.ok(lastMail('admin@test.local', 'طلب جديد') || lastMail(S.config.notifyEmail, 'طلب جديد'));

  // العميل لا يرى طلب غيره
  const other = await newUser('other@test.local');
  assert.equal((await other.get('/api/orders/' + o.code)).status, 404);
  assert.equal((await cu.get('/api/orders/' + o.code)).status, 200);

  // الأدمن: لا تأكيد بدون رسوم توصيل
  assert.equal((await admin.post(`/api/admin/orders/${o.id}/confirm`, {})).status, 400);
  // لا يمكن بدء التجهيز قبل التأكيد
  assert.equal((await admin.post(`/api/admin/orders/${o.id}/status`, { status: 'preparing' })).status, 400);
  // محاولة اتصال بدون رد
  const nr = (await admin.post(`/api/admin/orders/${o.id}/call`, { result: 'no_answer' })).data.order;
  assert.equal(nr.status, 'no_answer'); assert.equal(nr.call_attempts, 1);
  // تأكيد بعد المكالمة
  const cf = await admin.post(`/api/admin/orders/${o.id}/confirm`, { deliveryFee: 25, etaMinutes: 45, adminNote: 'العميل أكد العنوان' });
  assert.equal(cf.status, 200, JSON.stringify(cf.data));
  assert.equal(cf.data.order.status, 'confirmed'); assert.equal(cf.data.order.total, 365); assert.equal(cf.data.order.delivery_fee, 25);
  await new Promise((r2) => setTimeout(r2, 50));
  const m2 = lastMail('cash@test.local', 'تم تأكيد طلبك');
  assert.ok(m2 && m2.html.includes('365') && m2.html.includes('45 دقيقة'));
  assert.equal((await admin.post(`/api/admin/orders/${o.id}/confirm`, { deliveryFee: 10 })).status, 400, 'لا يُؤكد مرتين');
  // لا يمكن للعميل الإلغاء بعد التأكيد
  assert.equal((await cu.post(`/api/orders/${o.code}/cancel`)).status, 400);
  // المسار: تجهيز → توصيل → تسليم
  for (const st of ['preparing', 'out_for_delivery', 'completed']) {
    const x = await admin.post(`/api/admin/orders/${o.id}/status`, { status: st });
    assert.equal(x.status, 200, st + JSON.stringify(x.data));
  }
  await new Promise((r2) => setTimeout(r2, 80));
  for (const s of ['جاري تجهيز', 'في الطريق', 'بالهنا والشفا']) assert.ok(lastMail('cash@test.local', s), 'إيميل ' + s);
  const done = (await cu.get('/api/orders/' + o.code)).data.order;
  assert.equal(done.status, 'completed'); assert.equal(done.payment_status, 'paid');
  assert.ok(done.events.length >= 6);
  assert.equal((await admin.post(`/api/admin/orders/${o.id}/status`, { status: 'preparing' })).status, 400, 'الحالة النهائية مقفولة');

  // تقييم بعد التسليم
  assert.equal((await other.post(`/api/orders/${o.code}/review`, { rating: 5 })).status, 404);
  assert.equal((await cu.post(`/api/orders/${o.code}/review`, { rating: 9 })).status, 400);
  assert.equal((await cu.post(`/api/orders/${o.code}/review`, { rating: 5, body: 'ممتاز' })).status, 201);
  assert.equal((await cu.post(`/api/orders/${o.code}/review`, { rating: 5 })).status, 400, 'مرة واحدة');
  assert.equal((await client(S.base).get('/api/reviews')).data.reviews.length, 8, 'لا يظهر قبل موافقة الأدمن');
  const pend = (await admin.get('/api/admin/reviews')).data.rows.find((x) => x.source === 'site');
  await admin.put('/api/admin/reviews/' + pend.id, { is_published: true });
  assert.equal((await client(S.base).get('/api/reviews')).data.reviews.length, 9);
});
test('طلب InstaPay: لا تجهيز قبل تأكيد الدفع', async () => {
  const cu = await newUser('insta@test.local', '01022223333');
  const it = await itemByName('وجبة عز المندي');
  const o = (await cu.post('/api/orders', { type: 'delivery', paymentMethod: 'instapay', name: 'منى', phone: '01022223333', address: addr, lines: [line(it.id, 1)] })).data.order;
  assert.equal(o.payment_status, 'awaiting');
  // تأكيد مع محاولة بدء التجهيز بدون دفع
  const bad = await admin.post(`/api/admin/orders/${o.id}/confirm`, { deliveryFee: 30, startPreparing: true });
  assert.equal(bad.status, 400);
  const cf = (await admin.post(`/api/admin/orders/${o.id}/confirm`, { deliveryFee: 30 })).data.order;
  assert.equal(cf.status, 'confirmed'); assert.equal(cf.payment_status, 'awaiting'); assert.equal(cf.total, 330);
  assert.equal((await admin.post(`/api/admin/orders/${o.id}/status`, { status: 'preparing' })).status, 400);
  await new Promise((r) => setTimeout(r, 50));
  assert.ok(lastMail('insta@test.local', 'تم تأكيد طلبك').html.includes('بانتظار إتمام الدفع'));
  const paid = (await admin.post(`/api/admin/orders/${o.id}/payment-received`)).data.order;
  assert.equal(paid.payment_status, 'paid'); assert.equal(paid.status, 'preparing');
  await new Promise((r) => setTimeout(r, 50));
  assert.ok(lastMail('insta@test.local', 'تم استلام الدفع'));
  assert.equal((await admin.post(`/api/admin/orders/${o.id}/payment-received`)).status, 400);
});
test('طلب InstaPay: دفع وتجهيز في خطوة واحدة', async () => {
  const cu = await newUser('insta2@test.local', '01033334444');
  const it = await itemByName('لحم مندي');
  const o = (await cu.post('/api/orders', { type: 'delivery', paymentMethod: 'instapay', name: 'كريم', phone: '01033334444', address: addr, lines: [line(it.id, 1, { variantId: it.variants[0].id })] })).data.order;
  const r = (await admin.post(`/api/admin/orders/${o.id}/confirm`, { deliveryFee: 20, paymentReceived: true, startPreparing: true })).data.order;
  assert.equal(r.status, 'preparing'); assert.equal(r.payment_status, 'paid'); assert.equal(r.total, 520);
});
test('طلب استلام من الفرع + تعديل السعر + إلغاء من العميل', async () => {
  const cu = await newUser('pick@test.local', '01044445555');
  const it = await itemByName('ربع كفتة');
  const o = (await cu.post('/api/orders', { type: 'pickup', paymentMethod: 'cash', name: 'سيد', phone: '01044445555', lines: [line(it.id, 1)] })).data.order;
  assert.equal(o.delivery_fee, 0); assert.equal(o.address_json, null);
  const cf = (await admin.post(`/api/admin/orders/${o.id}/confirm`, { adjustment: -10, adjustmentNote: 'خصم ودي' })).data.order;
  assert.equal(cf.total, 140);
  assert.equal((await admin.post(`/api/admin/orders/${o.id}/status`, { status: 'out_for_delivery' })).status, 400, 'استلام ليس توصيل');
  const ed = (await admin.patch(`/api/admin/orders/${o.id}`, { adjustment: -20 })).data.order;
  assert.equal(ed.total, 130);
  await new Promise((r) => setTimeout(r, 50));
  assert.ok(lastMail('pick@test.local', 'تعديل على طلبك'));
  // طلب جديد يلغيه العميل
  const o2 = (await cu.post('/api/orders', { type: 'pickup', paymentMethod: 'cash', name: 'سيد', phone: '01044445555', lines: [line(it.id, 1)] })).data.order;
  const c = (await cu.post(`/api/orders/${o2.code}/cancel`)).data.order;
  assert.equal(c.status, 'cancelled');
  await new Promise((r) => setTimeout(r, 50));
  assert.ok(lastMail(S.config.notifyEmail, 'العميل ألغى'));
});
test('رفض الطلب من المطعم مع السبب + الحد الأدنى + إيقاف الطلبات', async () => {
  const cu = await newUser('rej@test.local', '01055556666');
  const it = await itemByName('لسان عصفور');
  const o = (await cu.post('/api/orders', { type: 'delivery', paymentMethod: 'cash', name: 'علي', phone: '01055556666', address: addr, lines: [line(it.id, 1)] })).data.order;
  const rj = (await admin.post(`/api/admin/orders/${o.id}/status`, { status: 'rejected', reason: 'خارج نطاق التوصيل' })).data.order;
  assert.equal(rj.status, 'rejected');
  await new Promise((r) => setTimeout(r, 50));
  assert.ok(lastMail('rej@test.local', 'تم إلغاء').html.includes('خارج نطاق التوصيل'));
  await admin.put('/api/admin/settings', { min_order: 100 });
  assert.equal((await cu.post('/api/orders', { type: 'delivery', paymentMethod: 'cash', name: 'علي', phone: '01055556666', address: addr, lines: [line(it.id, 1)] })).status, 400);
  assert.equal((await cu.post('/api/orders', { type: 'pickup', paymentMethod: 'cash', name: 'علي', phone: '01055556666', lines: [line(it.id, 1)] })).status, 201, 'الاستلام بدون حد أدنى');
  await admin.put('/api/admin/settings', { min_order: 0, accepting_orders: false });
  assert.equal((await cu.post('/api/orders', { type: 'pickup', paymentMethod: 'cash', name: 'علي', phone: '01055556666', lines: [line(it.id, 1)] })).status, 503);
  await admin.put('/api/admin/settings', { accepting_orders: true });
});
test('صنف غير متاح لا يُطلب + إضافات', async () => {
  const cu = await newUser('na@test.local', '01066667777');
  const it = await itemByName('مياه كبيرة');
  await admin.patch(`/api/admin/items/${it.id}/availability`, { is_available: false });
  assert.equal((await cu.post('/api/orders', { type: 'pickup', paymentMethod: 'cash', name: 'ك', phone: '01066667777', lines: [line(it.id, 1)] })).status, 400);
  await admin.patch(`/api/admin/items/${it.id}/availability`, { is_available: true });
  const full = (await admin.get('/api/admin/menu')).data.categories.flatMap((c) => c.items).find((x) => x.id === it.id);
  await admin.put('/api/admin/items/' + it.id, { ...full, base_price: full.raw_base_price, extras: [{ name: 'ثلج', price: 5 }] });
  const withExtra = await itemByName('مياه كبيرة');
  const q = (await client(S.base).post('/api/quote', { lines: [line(it.id, 2, { extraIds: [withExtra.extras[0].id] })] })).data;
  assert.equal(q.total, 40);
});

// ---------------- لوحة الأدمن ----------------
test('الأدمن: إنشاء وتعديل وحذف تصنيف وصنف بأحجام', async () => {
  const c = await admin.post('/api/admin/categories', { name: 'حلويات' });
  assert.equal(c.status, 201);
  const it = await admin.post('/api/admin/items', { category_id: c.data.id, name: 'كنافة', description: 'كنافة بالقشطة', variants: [{ name: 'فرد', price: 60 }, { name: 'عائلي', price: 200 }], is_featured: true });
  assert.equal(it.status, 201, JSON.stringify(it.data));
  assert.equal((await admin.post('/api/admin/items', { category_id: c.data.id, name: 'بدون سعر' })).status, 400);
  const got = await itemByName('كنافة');
  assert.equal(got.price_from, 60); assert.equal(got.variants.length, 2);
  // تعديل: حذف حجم وإضافة آخر مع الحفاظ على id
  const full = (await admin.get('/api/admin/menu')).data.categories.flatMap((x) => x.items).find((x) => x.id === got.id);
  await admin.put('/api/admin/items/' + got.id, { ...full, variants: [{ id: full.variants[0].id, name: 'فرد', price: 65 }, { name: 'وسط', price: 120 }] });
  const upd = await itemByName('كنافة');
  assert.deepEqual(upd.variants.map((v) => [v.name, v.price]), [['فرد', 65], ['وسط', 120]]);
  assert.equal(upd.variants[0].id, full.variants[0].id);
  // حذف تصنيف فيه أصناف مرفوض إلا بـ force
  assert.equal((await admin.del('/api/admin/categories/' + c.data.id)).status, 400);
  assert.equal((await admin.del('/api/admin/items/' + got.id)).status, 200);
  assert.equal((await admin.del('/api/admin/categories/' + c.data.id)).status, 200);
});
test('الأدمن: ترتيب + بانرات + كوبونات + تقييمات يدوية', async () => {
  const cats = (await admin.get('/api/admin/menu')).data.categories.map((c) => c.id);
  assert.equal((await admin.post('/api/admin/reorder', { type: 'categories', ids: [...cats].reverse() })).status, 200);
  assert.equal((await client(S.base).get('/api/menu')).data.categories[0].id, cats[cats.length - 1]);
  assert.equal((await admin.post('/api/admin/reorder', { type: 'categories', ids: cats })).status, 200);
  const b = await admin.post('/api/admin/banners', { title: 'عرض خاص', is_active: true });
  assert.equal(b.status, 201);
  assert.ok((await client(S.base).get('/api/menu')).data.banners.find((x) => x.title === 'عرض خاص'));
  assert.equal((await admin.post('/api/admin/coupons', { code: 'ahlan10', type: 'percent', value: 10 })).status, 400, 'كود مكرر');
  const rv = await admin.post('/api/admin/reviews', { author: 'عميل', rating: 5, body: 'تجربة', source: 'google', is_published: true });
  assert.equal(rv.status, 201, JSON.stringify(rv.data));
});
test('الحجوزات: طلب + تأكيد + إيميلات', async () => {
  const c = client(S.base);
  const tomorrow = new Date(Date.now() + 86400e3).toISOString().slice(0, 10);
  const base = { type: 'birthday', name: 'نورا', phone: '01077778888', email: 'res@test.local', date: tomorrow, time: '20:30', guests: 12, occasionName: 'سلمى' };
  assert.equal((await c.post('/api/reservations', { ...base, date: '2020-01-01' })).status, 400);
  assert.equal((await c.post('/api/reservations', { ...base, time: '25:00' })).status, 400);
  assert.equal((await c.post('/api/reservations', { ...base, guests: 0 })).status, 400);
  const r = await c.post('/api/reservations', base);
  assert.equal(r.status, 201, JSON.stringify(r.data));
  await new Promise((r2) => setTimeout(r2, 50));
  assert.ok(lastMail('res@test.local', 'استلمنا طلب'));
  const row = (await admin.get('/api/admin/reservations?status=new')).data.rows.find((x) => x.id === r.data.id);
  assert.equal(row.occasion_name, 'سلمى');
  await admin.patch('/api/admin/reservations/' + row.id, { status: 'confirmed', admin_note: 'تم تجهيز التورتة' });
  await new Promise((r2) => setTimeout(r2, 50));
  assert.ok(lastMail('res@test.local', 'تم تأكيد حجزك').html.includes('تم تجهيز التورتة'));
});
test('تواصل معنا', async () => {
  const c = client(S.base);
  assert.equal((await c.post('/api/contact', { name: 'ك', message: 'رسالة' })).status, 400, 'لازم وسيلة تواصل');
  assert.equal((await c.post('/api/contact', { name: 'سامي', email: 'sami@test.local', message: 'عندي اقتراح' })).status, 201);
  await new Promise((r) => setTimeout(r, 50));
  assert.ok(lastMail('sami@test.local', 'وصلتنا رسالتك'));
  assert.equal((await admin.get('/api/admin/messages')).data.rows.length >= 1, true);
});
test('إدارة الأدمن: إضافة أدمن ثاني بدعوة وحماية آخر أدمن', async () => {
  const r = await admin.post('/api/admin/admins', { name: 'المدير الثاني', email: 'boss2@test.local' });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  await new Promise((r2) => setTimeout(r2, 50));
  const m = lastMail('boss2@test.local', 'تمت دعوتك');
  assert.ok(m);
  const c2 = client(S.base);
  assert.equal((await c2.post('/api/auth/reset-password', { token: tokenFrom(m), password: 'Boss12345' })).status, 200);
  assert.equal((await c2.post('/api/auth/login', { email: 'boss2@test.local', password: 'Boss12345' })).status, 200);
  assert.equal((await c2.get('/api/admin/stats')).status, 200);
  assert.equal((await c2.del('/api/admin/admins/' + r.data.id)).status, 400, 'لا يمكنه إزالة نفسه');
  const me = (await admin.get('/api/auth/me')).data.user;
  assert.equal((await admin.del('/api/admin/admins/' + r.data.id)).status, 200);
  assert.equal((await c2.get('/api/admin/stats')).status, 403);
  assert.equal((await admin.del('/api/admin/admins/' + me.id)).status, 400, 'آخر أدمن');
});
test('حظر عميل + تفاصيل العملاء + الإحصائيات', async () => {
  const cu = await newUser('blk@test.local', '01088889999');
  const list = (await admin.get('/api/admin/customers?q=blk@')).data.rows;
  assert.equal(list.length, 1);
  await admin.patch('/api/admin/customers/' + list[0].id, { is_blocked: true, admin_note: 'مزعج' });
  assert.equal((await cu.get('/api/auth/me')).data.user, null, 'الجلسة تتوقف فورًا');
  assert.equal((await client(S.base).post('/api/auth/login', { email: 'blk@test.local', password: 'Passw0rd1' })).status, 403);
  const d = (await admin.get('/api/admin/customers/' + list[0].id)).data;
  assert.equal(d.user.admin_note, 'مزعج');
  const st = (await admin.get('/api/admin/stats')).data;
  assert.ok(st.today.orders >= 1); assert.equal(st.daily.length, 14); assert.ok(st.top_items.length >= 1);
  const ol = (await admin.get('/api/admin/orders?status=completed&q=HZ')).data;
  assert.ok(ol.total >= 1); assert.ok(ol.orders[0].items_count >= 1);
});
test('الإعدادات + توقيع Cloudinary + سجل المراجعة', async () => {
  const s = (await admin.put('/api/admin/settings', { announcement: 'أهلًا بكم', receipt_width: 58 })).data;
  assert.equal(s.announcement, 'أهلًا بكم'); assert.equal(s.receipt_width, 58);
  assert.equal((await admin.put('/api/admin/settings', { receipt_width: 70 })).status, 400);
  await admin.put('/api/admin/settings', { receipt_width: 80 });
  const sig = (await admin.post('/api/admin/upload-signature')).data;
  const expect = crypto.createHash('sha1').update(`folder=hadramout&timestamp=${sig.timestamp}shhh`).digest('hex');
  assert.equal(sig.signature, expect); assert.equal(sig.cloudName, 'democloud');
  assert.ok((await admin.get('/api/admin/audit')).data.rows.length > 5);
});
test('SSE: الأدمن يستلم إشعار طلب جديد لحظيًا', async () => {
  const ctl = new AbortController();
  const res = await fetch(S.base + '/api/admin/stream', { headers: { Cookie: Object.entries(admin.jar).map(([k, v]) => `${k}=${v}`).join('; ') }, signal: ctl.signal });
  assert.equal(res.status, 200); assert.match(res.headers.get('content-type'), /event-stream/);
  const reader = res.body.getReader();
  const cu = await newUser('sse@test.local', '01099990000');
  const it = await itemByName('مياه صغيرة');
  const got = new Promise(async (resolve) => {
    let buf = '';
    for (;;) { const { value, done } = await reader.read(); if (done) return resolve(buf); buf += Buffer.from(value).toString(); if (buf.includes('event: order')) return resolve(buf); }
  });
  await cu.post('/api/orders', { type: 'pickup', paymentMethod: 'cash', name: 'س', phone: '01099990000', lines: [line(it.id, 1)] });
  const data = await Promise.race([got, new Promise((r) => setTimeout(() => r('TIMEOUT'), 3000))]);
  ctl.abort();
  assert.match(data, /"kind":"new"/);
});
test('أمان: API غير موجود و JSON خاطئ', async () => {
  const c = client(S.base);
  assert.equal((await c.get('/api/nothing')).status, 404);
  const r = await fetch(S.base + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad' });
  assert.equal(r.status, 400);
});
