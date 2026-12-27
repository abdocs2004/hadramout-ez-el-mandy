// أدوات الواجهة المشتركة: قوالب آمنة، تنسيقات، إشعارات، نوافذ
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Raw(s);
const str = (v) => (v == null || v === false ? '' : v instanceof Raw ? v.s : Array.isArray(v) ? v.map(str).join('') : esc(v));
// قالب يهرّب كل القيم تلقائيًا (حماية XSS)
export const html = (strings, ...vals) => { let o = ''; strings.forEach((s, i) => { o += s + (i < vals.length ? str(vals[i]) : ''); }); return new Raw(o); };

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const money = (n) => `${Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })} ج.م`;
export const num = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
export const parseDate = (s) => (s ? new Date(String(s).replace(' ', 'T') + 'Z') : null);
export const fmtDate = (s) => { const d = parseDate(s); return d ? d.toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Cairo' }) : ''; };
export const fmtDay = (s) => { const d = parseDate(s); return d ? d.toLocaleDateString('ar-EG', { dateStyle: 'medium', timeZone: 'Africa/Cairo' }) : ''; };
export const ago = (s) => {
  const d = parseDate(s); if (!d) return '';
  const m = Math.round((Date.now() - d.getTime()) / 60000);
  if (m < 1) return 'الآن'; if (m < 60) return `منذ ${m} دقيقة`;
  const h = Math.round(m / 60); if (h < 24) return `منذ ${h} ساعة`;
  return fmtDay(s);
};
export const debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

// صور Cloudinary: تحسين تلقائي للمقاس والجودة
export function img(url, w = 600) {
  if (!url) return '';
  if (url.includes('res.cloudinary.com') && url.includes('/upload/') && !url.includes('/upload/w_')) return url.replace('/upload/', `/upload/c_fill,w_${w},q_auto,f_auto/`);
  return url;
}

export const STATUS = {
  new: 'تم استلام الطلب', no_answer: 'لم يتم الرد', confirmed: 'تم التأكيد', preparing: 'جاري التجهيز',
  out_for_delivery: 'خرج للتوصيل', ready_for_pickup: 'جاهز للاستلام', completed: 'تم التسليم', cancelled: 'ملغي', rejected: 'مرفوض',
};
export const PAY = { unpaid: 'الدفع عند الاستلام', awaiting: 'بانتظار الدفع', paid: 'تم الدفع' };
export const PAYM = { cash: 'كاش', instapay: 'InstaPay' };
export const TYPE = { delivery: 'توصيل', pickup: 'استلام من الفرع' };
export const RES_TYPE = { table: 'حجز طاولة', birthday: 'عيد ميلاد', event: 'مناسبة / عزومة' };

const EMO = [['المندي', '🍛'], ['الصواني', '🍽️'], ['المشويات', '🍢'], ['الوجبات', '🍗'], ['عروض', '🏷️'], ['الطواجن', '🥘'], ['المحاشي', '🥬'], ['التسوية', '🔥'], ['كبدة', '🥩'], ['السندوتشات', '🥪'], ['البروست', '🍗'], ['المشروبات', '🥤']];
export const emojiFor = (name) => (EMO.find(([k]) => name.includes(k)) || [0, '🍽️'])[1];

export const ICON = {
  cart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6h15l-1.5 9h-12z"/><path d="M6 6 5 3H2"/><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11 12 3l9 8"/><path d="M5 10v10h14V10"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16v16H4z"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
  google: '<svg viewBox="0 0 48 48" width="20" height="20"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/><path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>',
  wa: '<svg viewBox="0 0 32 32"><path d="M16 3a13 13 0 0 0-11 19.9L3 29l6.3-2A13 13 0 1 0 16 3zm0 2.4a10.6 10.6 0 1 1-5.6 19.6l-.4-.2-3.7 1.2 1.2-3.6-.3-.4A10.6 10.6 0 0 1 16 5.4zm-4 5.4c-.3 0-.7.1-1 .5-.4.4-1.3 1.2-1.3 3s1.3 3.5 1.5 3.7c.2.3 2.6 4.1 6.4 5.6 3.1 1.2 3.8 1 4.4.9.7-.1 2.1-.9 2.4-1.7.3-.8.3-1.5.2-1.7-.1-.1-.3-.2-.7-.4l-2.3-1.1c-.3-.1-.6-.2-.8.2-.2.3-.9 1.1-1.1 1.3-.2.2-.4.3-.7.1-.4-.2-1.4-.5-2.7-1.6-1-.9-1.7-2-1.9-2.3-.2-.4 0-.5.1-.7l.5-.6c.2-.2.2-.4.4-.6.1-.2 0-.4 0-.6l-1-2.4c-.2-.6-.5-.5-.7-.5h-.6z"/></svg>',
};

// ---------- إشعارات ----------
export function toast(msg, type = '') {
  let box = $('#toasts');
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.className = 'toasts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.append(box); }
  const t = document.createElement('div');
  t.className = 'toast ' + type; t.textContent = (type === 'ok' ? '✅ ' : type === 'err' ? '⚠️ ' : '') + msg;
  box.append(t);
  setTimeout(() => { t.style.transition = 'opacity .3s'; t.style.opacity = 0; setTimeout(() => t.remove(), 300); }, type === 'err' ? 5000 : 3000);
}

// ---------- نافذة منبثقة ----------
export function openModal(contentHtml, { onClose, cls = '' } = {}) {
  const root = document.createElement('div');
  root.className = 'modal'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true');
  root.innerHTML = `<div class="sheet ${cls}"><button class="close" aria-label="إغلاق">✕</button>${contentHtml instanceof Raw ? contentHtml.s : contentHtml}</div>`;
  const ov = document.createElement('div'); ov.className = 'overlay'; ov.dataset.m = '1';
  document.body.append(ov, root);
  document.body.style.overflow = 'hidden';
  requestAnimationFrame(() => { ov.classList.add('on'); root.classList.add('on'); });
  const prevFocus = document.activeElement;
  const close = () => {
    ov.classList.remove('on'); root.classList.remove('on'); document.body.style.overflow = '';
    document.removeEventListener('keydown', onKey);
    setTimeout(() => { ov.remove(); root.remove(); }, 300);
    if (prevFocus && prevFocus.focus) try { prevFocus.focus(); } catch {}
    onClose && onClose();
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  ov.addEventListener('click', close);
  root.addEventListener('click', (e) => { if (e.target === root) close(); });
  $('.close', root).addEventListener('click', close);
  const first = $('input,button:not(.close),select,textarea', root); if (first) setTimeout(() => first.focus({ preventScroll: true }), 120);
  return { root, close, el: $('.sheet', root) };
}
export function confirmBox(message, { ok = 'تأكيد', danger = false } = {}) {
  return new Promise((resolve) => {
    let done = false;
    const m = openModal(html`<div class="m-body"><h3>${message}</h3><div style="display:flex;gap:.6rem;margin-top:1.2rem"><button class="btn ${danger ? 'btn-primary' : 'btn-dark'}" data-ok>${ok}</button><button class="btn btn-ghost" data-no>إلغاء</button></div></div>`, { onClose: () => { if (!done) resolve(false); } });
    $('[data-ok]', m.root).onclick = () => { done = true; resolve(true); m.close(); };
    $('[data-no]', m.root).onclick = () => m.close();
  });
}

export async function withBtn(btn, fn) {
  if (!btn) return fn();
  const old = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spin"></span>';
  try { return await fn(); } finally { btn.disabled = false; btn.innerHTML = old; }
}
export function formData(form) {
  const o = {};
  for (const [k, v] of new FormData(form)) o[k] = v;
  return o;
}
export function copyText(t) { navigator.clipboard && navigator.clipboard.writeText(t).then(() => toast('تم النسخ', 'ok')); }
export const waLink = (phone, text = '') => `https://wa.me/${phone}${text ? '?text=' + encodeURIComponent(text) : ''}`;
