'use strict';
const config = require('../config');
const { escapeHtml: h } = require('../lib/util');

const BRAND = { name: 'حضرموت عز المندي', brown: '#4a2616', gold: '#c8932f', cream: '#f6efe2', ember: '#d9531e' };
const money = (n) => `${Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 })} ج.م`;

const STATUS_AR = {
  new: 'تم استلام الطلب', confirmed: 'تم تأكيد الطلب', preparing: 'جاري التجهيز',
  out_for_delivery: 'خرج للتوصيل', ready_for_pickup: 'جاهز للاستلام', completed: 'تم التسليم',
  cancelled: 'ملغي', rejected: 'مرفوض', no_answer: 'لم يتم الرد',
};

function layout(title, bodyHtml, { cta, ctaUrl, pre } = {}) {
  const button = cta && ctaUrl
    ? `<p style="text-align:center;margin:28px 0"><a href="${h(ctaUrl)}" style="background:${BRAND.ember};color:#fff;text-decoration:none;padding:14px 34px;border-radius:999px;font-weight:700;font-size:16px;display:inline-block">${h(cta)}</a></p>` : '';
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${h(title)}</title></head>
<body style="margin:0;background:#ece3d1;font-family:Tahoma,'Segoe UI',Arial,sans-serif;direction:rtl">
<span style="display:none;max-height:0;overflow:hidden">${h(pre || title)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ece3d1;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:${BRAND.cream};border-radius:18px;overflow:hidden;box-shadow:0 8px 30px rgba(74,38,22,.15)">
<tr><td style="background:${BRAND.brown};padding:26px 24px;text-align:center;border-bottom:4px solid ${BRAND.gold}">
<div style="color:${BRAND.gold};font-size:13px;letter-spacing:2px;margin-bottom:6px">HADRAMOUT EZ EL MANDY</div>
<div style="color:#fff;font-size:26px;font-weight:800">${BRAND.name}</div></td></tr>
<tr><td style="padding:30px 28px;color:#3a2a20;font-size:16px;line-height:1.9">
<h1 style="margin:0 0 14px;font-size:22px;color:${BRAND.brown}">${h(title)}</h1>
${bodyHtml}${button}
</td></tr>
<tr><td style="background:#e8dcc3;padding:18px 24px;text-align:center;color:#6b5646;font-size:13px;line-height:1.8">
مول صن جيت – حدائق أكتوبر · مفتوح 24 ساعة<br>
📞 01039694806 · 01039694808<br>
<a href="${config.baseUrl}" style="color:${BRAND.ember};text-decoration:none">${config.baseUrl.replace(/^https?:\/\//, '')}</a>
</td></tr></table></td></tr></table></body></html>`;
}
const p = (s) => `<p style="margin:0 0 12px">${s}</p>`;
const strip = (html) => html.replace(/<(br|\/p|\/tr|\/h1)>/gi, '\n').replace(/<[^>]+>/g, '').replace(/\n{3,}/g, '\n\n').trim();
const make = (subject, title, body, opts) => { const html = layout(title, body, opts); return { subject, html, text: strip(body) }; };

function orderTable(o) {
  const rows = (o.items || []).map((i) => {
    const ex = (i.extras || []).map((e) => e.name).join('، ');
    return `<tr><td style="padding:8px 0;border-bottom:1px solid #e3d6bb">${h(i.name)}${i.variant_name ? ` <span style="color:#8a6f5a">(${h(i.variant_name)})</span>` : ''}${ex ? `<br><span style="color:#8a6f5a;font-size:13px">+ ${h(ex)}</span>` : ''}${i.note ? `<br><span style="color:#8a6f5a;font-size:13px">ملاحظة: ${h(i.note)}</span>` : ''}</td>
<td style="padding:8px 8px;border-bottom:1px solid #e3d6bb;white-space:nowrap;text-align:center">× ${i.qty}</td>
<td style="padding:8px 0;border-bottom:1px solid #e3d6bb;white-space:nowrap;text-align:left">${money(i.line_total)}</td></tr>`;
  }).join('');
  const line = (label, val, strong) => `<tr><td colspan="2" style="padding:5px 0;${strong ? 'font-weight:800;font-size:18px;color:' + BRAND.brown : ''}">${label}</td><td style="padding:5px 0;text-align:left;${strong ? 'font-weight:800;font-size:18px;color:' + BRAND.brown : ''}">${val}</td></tr>`;
  let t = `<table width="100%" cellpadding="0" cellspacing="0" style="margin:14px 0;font-size:15px">${rows}`;
  t += line('إجمالي الأصناف', money(o.subtotal - o.items_discount));
  if (o.coupon_discount > 0) t += line(`كوبون ${h(o.coupon_code || '')}`, '− ' + money(o.coupon_discount));
  if (o.type === 'delivery') t += line('رسوم التوصيل', o.delivery_fee == null ? '<span style="color:#8a6f5a">تُحدد بعد مكالمة المطعم</span>' : money(o.delivery_fee));
  if (o.adjustment) t += line(h(o.adjustment_note || 'تعديل'), (o.adjustment > 0 ? '+ ' : '− ') + money(Math.abs(o.adjustment)));
  t += line(o.type === 'delivery' && o.delivery_fee == null ? 'الإجمالي المبدئي (بدون التوصيل)' : 'الإجمالي النهائي', money(o.total), true);
  return t + '</table>';
}
function orderMeta(o) {
  const a = o.address;
  const where = o.type === 'delivery'
    ? `🛵 توصيل إلى: ${h([a.street, 'عمارة ' + a.building, a.floor && 'الدور ' + a.floor, a.apartment && 'شقة ' + a.apartment, 'حدائق أكتوبر'].filter(Boolean).join('، '))}`
    : '🏬 استلام من الفرع: مول صن جيت – حدائق أكتوبر';
  const pay = o.payment_method === 'instapay' ? 'InstaPay (دفع مسبق)' : (o.type === 'delivery' ? 'كاش عند الاستلام' : 'كاش من الفرع');
  return `<div style="background:#fff;border-radius:12px;padding:14px 16px;margin:10px 0;font-size:15px;line-height:2">
<b>رقم الطلب:</b> ${h(o.code)}<br>${where}<br>💳 الدفع: ${pay}${o.eta_minutes ? `<br>⏱️ الوقت المتوقع: حوالي ${o.eta_minutes} دقيقة` : ''}</div>`;
}
const track = (o) => `${config.baseUrl}/orders/${o.code}`;

const T = {
  verify_email: ({ name, url }) => make('أكّد بريدك الإلكتروني — حضرموت عز المندي', 'أهلًا بيك يا ' + name + ' 👋',
    p('سعداء بانضمامك لعيلة حضرموت عز المندي! اضغط على الزر لتأكيد بريدك وتفعيل حسابك.') + p('الرابط صالح لمدة 48 ساعة.'), { cta: 'تأكيد البريد الإلكتروني', ctaUrl: url }),
  welcome: ({ name }) => make('تم تفعيل حسابك 🎉', 'حسابك جاهز يا ' + name,
    p('تم تأكيد بريدك بنجاح. تقدر دلوقتي تطلب مندي ومشويات لحد باب بيتك في حدائق أكتوبر، وتتابع طلباتك وتحفظ عناوينك.'), { cta: 'تصفح المنيو', ctaUrl: config.baseUrl + '/menu' }),
  reset_password: ({ name, url }) => make('استعادة كلمة المرور', 'إعادة تعيين كلمة المرور',
    p(`أهلًا ${h(name)}، وصلنا طلب لإعادة تعيين كلمة المرور لحسابك.`) + p('لو إنت اللي طلبت، اضغط الزر (صالح لمدة ساعة). ولو ماطلبتش، تجاهل الرسالة وحسابك في أمان.'), { cta: 'اختيار كلمة مرور جديدة', ctaUrl: url }),
  password_changed: ({ name }) => make('تم تغيير كلمة المرور', 'تم تغيير كلمة المرور',
    p(`أهلًا ${h(name)}، تم تغيير كلمة مرور حسابك بنجاح.`) + p('لو إنت ماغيرتهاش، كلمنا فورًا على 01039694806.')),
  admin_invite: ({ name, url }) => make('تمت دعوتك لإدارة مطعم حضرموت عز المندي', 'أهلًا ' + name,
    p('تم إنشاء حساب إدارة لك على منصة المطعم. اضغط على الزر لاختيار كلمة مرورك والدخول للوحة التحكم.') + p('الرابط صالح لمدة 48 ساعة.'), { cta: 'تعيين كلمة المرور', ctaUrl: url }),

  order_received: (o) => make(`استلمنا طلبك ${o.code} ✅`, 'استلمنا طلبك يا ' + o.customer_name,
    p('طلبك وصل للمطعم، <b>وهيتواصل معاك أحد موظفينا قريبًا</b> على رقم ' + h(o.phone) + ' لتأكيد الطلب والعنوان' + (o.type === 'delivery' ? ' وتحديد رسوم التوصيل' : '') + (o.payment_method === 'instapay' ? ' وإتمام الدفع عبر InstaPay' : '') + '.')
    + orderMeta(o) + orderTable(o) + p('<span style="color:#8a6f5a;font-size:14px">لن يبدأ تجهيز الطلب إلا بعد التأكيد.</span>'), { cta: 'تابع طلبك', ctaUrl: track(o) }),
  order_confirmed: (o) => make(`تم تأكيد طلبك ${o.code}`, 'تم تأكيد طلبك ✅',
    p('اتأكد طلبك بعد مكالمة المطعم. دي تفاصيل الفاتورة النهائية:') + orderMeta(o) + orderTable(o)
    + (o.payment_method === 'instapay' && o.payment_status !== 'paid' ? p('⏳ بانتظار إتمام الدفع عبر InstaPay، وهنبدأ التجهيز فور استلامه.') : ''), { cta: 'تابع طلبك', ctaUrl: track(o) }),
  order_paid: (o) => make(`تم استلام الدفع — ${o.code}`, 'تم الدفع وجاري التجهيز 🔥',
    p('استلمنا المبلغ بنجاح، ومطبخنا بدأ تجهيز طلبك دلوقتي.') + orderMeta(o) + orderTable(o), { cta: 'تابع طلبك', ctaUrl: track(o) }),
  order_preparing: (o) => make(`جاري تجهيز طلبك ${o.code}`, 'جاري تجهيز طلبك 🔥',
    p('طلبك دخل المطبخ، وبنجهزه بإيدينا على أصوله.') + orderMeta(o), { cta: 'تابع طلبك', ctaUrl: track(o) }),
  order_out_for_delivery: (o) => make(`طلبك ${o.code} في الطريق 🛵`, 'طلبك خرج للتوصيل 🛵',
    p('الدليفري في طريقه إليك. جهّز تليفونك واستعد للاستلام.') + orderMeta(o) + (o.payment_status !== 'paid' ? p(`المطلوب دفعه عند الاستلام: <b>${money(o.total)}</b>`) : ''), { cta: 'تابع طلبك', ctaUrl: track(o) }),
  order_ready_for_pickup: (o) => make(`طلبك ${o.code} جاهز للاستلام`, 'طلبك جاهز للاستلام 🏬',
    p('تقدر تتفضل تستلم طلبك من الفرع في أي وقت.') + orderMeta(o) + (o.payment_status !== 'paid' ? p(`المطلوب دفعه: <b>${money(o.total)}</b>`) : ''), { cta: 'اتجاهات الفرع', ctaUrl: 'https://maps.app.goo.gl/iT1XC28kTw2X8fWM9' }),
  order_completed: (o) => make(`بالهنا والشفا — ${o.code}`, 'بالهنا والشفا 🤍',
    p('تم تسليم طلبك. يارب يكون عجبك! رأيك يهمنا ويساعدنا نكون أحسن.') + orderTable(o), { cta: 'قيّم تجربتك', ctaUrl: track(o) + '?review=1' }),
  order_cancelled: (o, { byRestaurant, reason } = {}) => make(`تم إلغاء الطلب ${o.code}`, byRestaurant ? 'نعتذر، تعذّر تنفيذ طلبك' : 'تم إلغاء طلبك',
    p(byRestaurant ? 'للأسف ماقدرناش ننفذ طلبك.' + (reason ? ` السبب: ${h(reason)}.` : '') + ' ممكن تتواصل معانا على 01039694806 لأي استفسار.' : 'تم إلغاء طلبك بناءً على طلبك.') + orderMeta(o)),
  order_updated: (o) => make(`تعديل على طلبك ${o.code}`, 'تم تعديل طلبك',
    p('حصل تعديل على طلبك بعد التواصل معاك. الفاتورة المحدّثة:') + orderMeta(o) + orderTable(o), { cta: 'تابع طلبك', ctaUrl: track(o) }),

  reservation_received: (r) => make('استلمنا طلب الحجز', 'استلمنا طلب حجزك ✅',
    p(`أهلًا ${h(r.name)}، طلب حجزك (${RES_TYPE[r.type]}) وصلنا، وهنتواصل معاك على ${h(r.phone)} لتأكيده.`) + resBox(r)),
  reservation_confirmed: (r) => make('تم تأكيد حجزك 🎉', 'تم تأكيد حجزك 🎉',
    p(`أهلًا ${h(r.name)}، حجزك اتأكد. في انتظارك!`) + resBox(r) + (r.admin_note ? p('ملاحظة من المطعم: ' + h(r.admin_note)) : '')),
  reservation_rejected: (r) => make('بخصوص طلب الحجز', 'نعتذر، تعذّر تأكيد الحجز',
    p(`أهلًا ${h(r.name)}، للأسف مش هنقدر نأكد الحجز في الموعد ده.` + (r.admin_note ? ' ' + h(r.admin_note) : '') + ' تقدر تكلمنا على 01039694806 لاختيار موعد بديل.') + resBox(r)),
  contact_autoreply: ({ name }) => make('وصلتنا رسالتك', 'شكرًا لتواصلك يا ' + name,
    p('وصلتنا رسالتك وهنرد عليك في أقرب وقت. ولو الموضوع عاجل، اتصل بنا على 01039694806.')),

  admin_new_order: (o) => make(`🔔 طلب جديد ${o.code} — ${money(o.total)}`, 'طلب جديد وصل',
    orderMeta(o) + p(`<b>العميل:</b> ${h(o.customer_name)} — ${h(o.phone)}`) + orderTable(o) + (o.notes ? p('ملاحظات العميل: ' + h(o.notes)) : ''), { cta: 'فتح الطلب في لوحة التحكم', ctaUrl: `${config.baseUrl}/admin#/orders/${o.id}` }),
  admin_order_cancelled: (o) => make(`العميل ألغى الطلب ${o.code}`, 'العميل ألغى الطلب', orderMeta(o) + p(`${h(o.customer_name)} — ${h(o.phone)}`)),
  admin_new_reservation: (r) => make(`📅 طلب حجز جديد — ${r.name}`, 'طلب حجز جديد', p(`${h(r.name)} — ${h(r.phone)}`) + resBox(r), { cta: 'فتح الحجوزات', ctaUrl: `${config.baseUrl}/admin#/reservations` }),
  admin_new_contact: (m) => make(`✉️ رسالة جديدة من ${m.name}`, 'رسالة جديدة', p(`<b>${h(m.name)}</b> — ${h(m.phone || '')} ${h(m.email || '')}`) + p(h(m.message).replace(/\n/g, '<br>'))),
  admin_new_review: (r) => make(`⭐ تقييم جديد من ${r.author}`, 'تقييم جديد ينتظر الموافقة', p(`${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}`) + p(h(r.body || '')), { cta: 'مراجعة التقييمات', ctaUrl: `${config.baseUrl}/admin#/reviews` }),
};
const RES_TYPE = { table: 'حجز طاولة', birthday: 'عيد ميلاد', event: 'مناسبة / عزومة' };
function resBox(r) {
  return `<div style="background:#fff;border-radius:12px;padding:14px 16px;margin:10px 0;line-height:2"><b>النوع:</b> ${RES_TYPE[r.type]}<br><b>التاريخ:</b> ${h(r.res_date)} — <b>الساعة:</b> ${h(r.res_time)}<br><b>عدد الأفراد:</b> ${r.guests}${r.occasion_name ? `<br><b>صاحب المناسبة:</b> ${h(r.occasion_name)}` : ''}${r.notes ? `<br><b>ملاحظات:</b> ${h(r.notes)}` : ''}</div>`;
}

const statusTemplate = { confirmed: 'order_confirmed', preparing: 'order_preparing', out_for_delivery: 'order_out_for_delivery', ready_for_pickup: 'order_ready_for_pickup', completed: 'order_completed' };
module.exports = { T, STATUS_AR, RES_TYPE, statusTemplate, money };
