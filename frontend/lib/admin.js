import { api } from '@/client/api.js';
import { esc, toast, PAY, TYPE } from '@/client/ui.js';

export const bus = new EventTarget();
export let settings = {};
export const setSettings = (s) => { settings = s; };

// ---------- الصوت ----------
let audioCtx = null, soundOn = localStorage.getItem('hz_sound') === '1';
export const isSoundOn = () => soundOn;
export function setSound(v) { soundOn = v; localStorage.setItem('hz_sound', v ? '1' : '0'); if (v) beep(); }
export function beep() {
  if (!soundOn) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const t0 = audioCtx.currentTime;
    [880, 1175, 880, 1175].forEach((f, i) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = 'sine'; o.frequency.value = f; o.connect(g); g.connect(audioCtx.destination);
      g.gain.setValueAtTime(0.0001, t0 + i * .22); g.gain.exponentialRampToValueAtTime(.35, t0 + i * .22 + .03); g.gain.exponentialRampToValueAtTime(.0001, t0 + i * .22 + .2);
      o.start(t0 + i * .22); o.stop(t0 + i * .22 + .22);
    });
  } catch {}
}

// ---------- رفع الصور (Cloudinary — توقيع من السيرفر ورفع مباشر) ----------
export async function uploadImage(file) {
  if (!file.type.startsWith('image/')) throw new Error('اختر ملف صورة');
  if (file.size > 10 * 1024 * 1024) throw new Error('حجم الصورة أكبر من 10MB');
  const sig = await api.post('/admin/upload-signature');
  const fd = new FormData();
  fd.append('file', file); fd.append('api_key', sig.apiKey); fd.append('timestamp', sig.timestamp); fd.append('signature', sig.signature); fd.append('folder', sig.folder);
  const r = await fetch(sig.uploadUrl, { method: 'POST', body: fd });
  const d = await r.json();
  if (!r.ok) throw new Error((d.error && d.error.message) || 'فشل رفع الصورة');
  return d.secure_url;
}
// ---------- الطباعة (فاتورة حرارية 58/80 مم) ----------
export function printOrder(o, kind = 'receipt') {
  const w = Number(settings.receipt_width) === 58 ? 58 : 80;
  const a = o.address || {};
  const rows = o.items.map((i) => `<tr><td class="q">${i.qty}×</td><td>${esc(i.name)}${i.variant_name ? ' (' + esc(i.variant_name) + ')' : ''}${(i.extras || []).length ? '<br><small>+ ' + esc(i.extras.map((e) => e.name).join('، ')) + '</small>' : ''}${i.note ? '<br><small>* ' + esc(i.note) + '</small>' : ''}</td>${kind === 'receipt' ? `<td class="p">${i.line_total}</td>` : ''}</tr>`).join('');
  const tot = kind === 'receipt' ? `<hr><div class="r"><span>إجمالي الأصناف</span><span>${o.subtotal - o.items_discount}</span></div>${o.coupon_discount ? `<div class="r"><span>كوبون</span><span>-${o.coupon_discount}</span></div>` : ''}${o.type === 'delivery' ? `<div class="r"><span>التوصيل</span><span>${o.delivery_fee == null ? '-' : o.delivery_fee}</span></div>` : ''}${o.adjustment ? `<div class="r"><span>${esc(o.adjustment_note || 'تعديل')}</span><span>${o.adjustment}</span></div>` : ''}<div class="r tot"><span>الإجمالي</span><span>${o.total} ج.م</span></div><div class="c">${o.payment_method === 'instapay' ? 'InstaPay' : 'كاش'} — ${PAY[o.payment_status]}</div>` : '';
  const doc = `<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>${o.code}</title><style>
  @page{size:${w}mm auto;margin:2mm}*{box-sizing:border-box}body{width:${w - 4}mm;margin:0 auto;font-family:Tahoma,Arial,sans-serif;font-size:${w === 58 ? 11 : 13}px;color:#000;direction:rtl}
  h1{font-size:${w === 58 ? 15 : 18}px;text-align:center;margin:2px 0}.c{text-align:center}hr{border:0;border-top:1px dashed #000;margin:5px 0}table{width:100%;border-collapse:collapse}td{padding:2px 0;vertical-align:top}.q{width:26px;font-weight:bold}.p{text-align:left;white-space:nowrap}small{font-size:.85em}
  .r{display:flex;justify-content:space-between}.tot{font-weight:bold;font-size:1.25em;margin-top:3px}.big{font-size:${kind === 'kitchen' ? 1.35 : 1}em}</style></head><body>
  <h1>${kind === 'kitchen' ? 'تذكرة المطبخ' : esc(settings.restaurant_name || 'حضرموت عز المندي')}</h1>
  ${kind === 'receipt' ? `<div class="c">${esc(settings.address || '')}<br>${esc(settings.phone_primary || '')}</div>` : ''}<hr>
  <div class="r"><b>طلب ${o.code}</b><span>${new Date(o.created_at.replace(' ', 'T') + 'Z').toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', dateStyle: 'short', timeStyle: 'short' })}</span></div>
  <div>${TYPE[o.type]} — ${esc(o.customer_name)}<br>${esc(o.phone)}</div>
  ${o.type === 'delivery' ? `<div>${esc(a.street)}، عمارة ${esc(a.building)}${a.floor ? '، دور ' + esc(a.floor) : ''}${a.apartment ? '، شقة ' + esc(a.apartment) : ''}${a.landmark ? '<br>' + esc(a.landmark) : ''}</div>` : ''}
  <hr><table class="big">${rows}</table>${tot}
  ${o.notes ? `<hr><div>ملاحظات: ${esc(o.notes)}</div>` : ''}<hr><div class="c">${kind === 'receipt' ? 'شكرًا لزيارتكم ❤' : ''}</div>
  <script>window.onload=()=>{window.print();setTimeout(()=>window.close(),400)}<\/script></body></html>`;
  const win = window.open('', '_blank', 'width=420,height=640');
  if (!win) return toast('اسمح بالنوافذ المنبثقة للطباعة', 'err');
  win.document.write(doc); win.document.close();
}

export const mapsLink = (a) => a.lat ? `https://www.google.com/maps?q=${a.lat},${a.lng}` : `https://www.google.com/maps/search/${encodeURIComponent([a.street, 'عمارة ' + a.building, 'حدائق أكتوبر'].join(' '))}`;
