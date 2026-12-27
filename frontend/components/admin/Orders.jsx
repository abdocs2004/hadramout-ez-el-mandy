import { useEffect, useState } from 'react';
import { api } from '@/client/api.js';
import { ago, fmtDate, money, STATUS, toast, TYPE } from '@/client/ui.js';
import { bus, mapsLink, printOrder } from '@/lib/admin.js';
import { reactModal } from '../reactModal';
import { Btn, F } from '../Spin';
import { useSubmit } from '../useSubmit';
import { attempt, Empty, Loading, PayBadge, StatusBadge, useLoad } from './ui';

const TABS = [['todo', '☎️ تحتاج اتصال', 'new,no_answer'], ['active', '🔥 قيد التنفيذ', 'confirmed,preparing,out_for_delivery,ready_for_pickup'], ['done', '✅ مكتملة', 'completed'], ['closed', '🚫 ملغية/مرفوضة', 'cancelled,rejected'], ['all', 'الكل', '']];
const muted = { color: 'var(--muted)' };

export const openOrder = (id, onClose) => reactModal((close) => <OrderDetails id={id} close={close} />, { cls: 'xl', onClose });

export function OrderRoute({ id }) {
  useEffect(() => { openOrder(id, () => (location.hash = '#/orders')); }, [id]);
  return null;
}

function OrderCard({ order: o, flash, onOpen }) {
  return (
    <article className={`ocard s-${o.status} ${flash ? 'fresh-flash' : ''}`} tabIndex={0} role="button" onClick={onOpen} onKeyDown={(e) => e.key === 'Enter' && onOpen()}>
      <div className="row-between"><b style={{ fontSize: '1.1rem' }} dir="ltr">{o.code}</b><StatusBadge status={o.status} /></div>
      <div style={{ margin: '.3rem 0' }}><b>{o.customer_name}</b> <a href={`tel:${o.phone}`} dir="ltr" onClick={(e) => e.stopPropagation()} style={{ color: 'var(--info)', fontWeight: 700 }}>{o.phone}</a></div>
      <div style={{ ...muted, fontSize: '.88rem' }}>{o.type === 'delivery' ? '🛵 ' + (o.address_short || '') : '🏬 استلام من الفرع'}</div>
      <div className="row-between" style={{ marginTop: '.5rem' }}>
        <div><span className={`pill-sm ${o.type === 'delivery' ? 'd' : 'p'}`}>{TYPE[o.type]}</span> <PayBadge order={o} /></div>
        <div><b style={{ fontSize: '1.15rem' }}>{money(o.total)}</b>{o.type === 'delivery' && o.delivery_fee == null && <small style={{ display: 'block', textAlign: 'end', ...muted }}>+ توصيل</small>}</div>
      </div>
      <div style={{ ...muted, fontSize: '.8rem', marginTop: '.3rem' }}>{ago(o.created_at)} · {o.items_count} صنف{o.call_attempts ? ` · 📞 ${o.call_attempts} محاولة` : ''}</div>
    </article>
  );
}

export default function Orders() {
  const [tab, setTab] = useState(() => sessionStorage.getItem('hz_otab') || 'todo');
  const [type, setType] = useState('');
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [flash, setFlash] = useState(null);
  const status = TABS.find((t) => t[0] === tab)[2];
  const list = useLoad(() => api.get(`/admin/orders?limit=60&status=${status}&type=${type}&q=${encodeURIComponent(q)}`), [tab, type, q]);
  const counts = useLoad(async () => {
    const out = {};
    for (const [k, , st] of TABS.slice(0, 2)) out[k] = (await api.get(`/admin/orders?limit=1&status=${st}`)).total;
    return out;
  });
  const refresh = () => { list.reload(); counts.reload(); };

  useEffect(() => { const t = setTimeout(() => setQ(text.trim()), 300); return () => clearTimeout(t); }, [text]);
  useEffect(() => {
    const onOrder = (e) => { setFlash(e.detail?.id); refresh(); };
    bus.addEventListener('order', onOrder);
    return () => bus.removeEventListener('order', onOrder);
  });

  return (
    <>
      <div className="toolbar">
        <div className="seg">
          {TABS.map(([k, label]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); sessionStorage.setItem('hz_otab', k); }}>
              {label}{counts.data?.[k] > 0 && <span className="n">{counts.data[k]}</span>}
            </button>
          ))}
        </div>
        <div style={{ flex: 1 }} />
        <input className="field" type="search" placeholder="بحث: رقم الطلب / الاسم / الموبايل" value={text} onChange={(e) => setText(e.target.value)} />
        <select className="field" value={type} onChange={(e) => setType(e.target.value)}><option value="">توصيل + استلام</option><option value="delivery">توصيل فقط</option><option value="pickup">استلام فقط</option></select>
      </div>
      {!list.data ? <Loading error={list.error} /> : list.data.orders.length ? (
        <div className="ocards">{list.data.orders.map((o) => <OrderCard key={o.id} order={o} flash={flash === o.id} onOpen={() => openOrder(o.id, refresh)} />)}</div>
      ) : <Empty><div style={{ fontSize: '3rem' }}>📭</div>لا توجد طلبات هنا</Empty>}
    </>
  );
}

// ---------- نافذة تفاصيل الطلب ----------
function OrderDetails({ id, close }) {
  const { data: d, error, reload } = useLoad(() => api.get('/admin/orders/' + id), [id]);
  const [mode, setMode] = useState('view');
  useEffect(() => { if (error && !d) { toast(error, 'err'); close(); } }, [error]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!d) return <div className="m-body pad"><Loading /></div>;
  const o = d.order, a = o.address || {};
  const redraw = () => { setMode('view'); reload(); };

  return (
    <div className="m-body pad">
      <div className="row-between"><h3 dir="ltr">{o.code}</h3><div><StatusBadge status={o.status} /> <PayBadge order={o} /></div></div>
      <div style={{ ...muted, fontSize: '.85rem' }}>{fmtDate(o.created_at)} · {TYPE[o.type]}{o.call_attempts ? ` · 📞 ${o.call_attempts} محاولة اتصال` : ''}</div>
      <div className="tw:mt-4 tw:grid tw:grid-cols-2 tw:gap-[.9rem] tw:max-[701px]:grid-cols-1">
        <div className="sec">
          <h4>العميل</h4>
          <div className="kv"><b>الاسم</b><span>{o.customer_name}</span><b>الموبايل</b><span dir="ltr" style={{ textAlign: 'end' }}><a href={`tel:${o.phone}`} style={{ color: 'var(--info)', fontWeight: 800 }}>{o.phone}</a></span><b>طلبات سابقة</b><span>{d.completed_orders} مكتمل</span></div>
          <div className="actions"><a className="btn btn-ok btn-sm" href={`tel:${o.phone}`}>📞 اتصال</a><a className="btn btn-sm" style={{ background: '#25d366', color: '#fff' }} target="_blank" rel="noopener" href={`https://wa.me/2${o.phone}`}>واتساب</a></div>
        </div>
        <div className="sec">
          <h4>{o.type === 'delivery' ? '🛵 عنوان التوصيل' : '🏬 استلام من الفرع'}</h4>
          {o.type === 'delivery' ? (
            <>
              <div>{a.street}، عمارة {a.building}{a.floor ? '، الدور ' + a.floor : ''}{a.apartment ? '، شقة ' + a.apartment : ''}</div>
              {a.landmark && <div style={muted}>📌 {a.landmark}</div>}
              <div className="actions"><a className="btn btn-info btn-sm" target="_blank" rel="noopener" href={mapsLink(a)}>🗺️ {a.lat ? 'الموقع على الخريطة' : 'بحث على الخريطة'}</a></div>
            </>
          ) : <div>العميل هيستلم من الفرع</div>}
        </div>
      </div>
      <div className="sec">
        <h4>الأصناف</h4>
        <table className="tbl"><tbody>
          {o.items.map((i, k) => (
            <tr key={k}>
              <td><b>{i.name}</b>{i.variant_name ? ` (${i.variant_name})` : ''}
                {i.extras.length > 0 && <><br /><small>+ {i.extras.map((e) => e.name).join('، ')}</small></>}
                {i.note && <><br /><small style={{ color: 'var(--ember)' }}>📝 {i.note}</small></>}
              </td>
              <td>× {i.qty}</td><td style={{ textAlign: 'end' }}>{money(i.line_total)}</td>
            </tr>
          ))}
        </tbody></table>
        {o.notes && <div className="alert warn" style={{ margin: '.6rem 0 0' }}>📝 ملاحظات العميل: {o.notes}</div>}
        <div style={{ marginTop: '.7rem' }}>
          <div className="sum-row"><span className="mut">إجمالي الأصناف</span><span>{money(o.subtotal - o.items_discount)}</span></div>
          {o.coupon_discount > 0 && <div className="sum-row"><span>كوبون {o.coupon_code}</span><span>− {money(o.coupon_discount)}</span></div>}
          {o.type === 'delivery' && <div className="sum-row"><span className="mut">التوصيل</span><span>{o.delivery_fee == null ? '— لم يُحدد —' : money(o.delivery_fee)}</span></div>}
          {!!o.adjustment && <div className="sum-row"><span>{o.adjustment_note || 'تعديل'}</span><span>{money(o.adjustment)}</span></div>}
          <div className="sum-row total"><span>الإجمالي</span><span>{money(o.total)}</span></div>
        </div>
        {o.admin_note && <div style={{ marginTop: '.5rem', ...muted }}>🗒️ {o.admin_note}</div>}
        {o.eta_minutes > 0 && <div style={muted}>⏱️ الوقت المتوقع: {o.eta_minutes} دقيقة</div>}
      </div>
      <div className="sec">
        {mode === 'confirm' ? <ConfirmForm order={o} done={redraw} back={() => setMode('view')} />
          : mode === 'edit' ? <EditForm order={o} done={redraw} back={() => setMode('view')} />
          : <Actions order={o} reload={reload} setMode={setMode} />}
      </div>
      <details className="sec">
        <summary style={{ cursor: 'pointer', fontWeight: 800 }}>سجل الطلب ({o.events.length})</summary>
        <ul className="timeline" style={{ marginTop: '.6rem' }}>
          {[...o.events].reverse().map((e, k) => <li key={k}><b>{e.status ? STATUS[e.status] : ''}{e.payment_status === 'paid' ? ' 💰 دفع' : ''}</b> {e.note || ''}<br /><small>{fmtDate(e.created_at)}{e.actor ? ' — ' + e.actor : ''}</small></li>)}
        </ul>
      </details>
      <div className="actions no-print"><button className="btn btn-dark btn-sm" onClick={() => printOrder(o, 'receipt')}>🖨️ طباعة فاتورة</button><button className="btn btn-ghost btn-sm" onClick={() => printOrder(o, 'kitchen')}>👨‍🍳 تذكرة المطبخ</button></div>
    </div>
  );
}

function Actions({ order: o, reload, setMode }) {
  const [busy, setBusy] = useState('');
  const s = o.status, base = `/admin/orders/${o.id}`;
  const insta = o.payment_method === 'instapay' && o.payment_status !== 'paid';
  async function run(key, fn, ok) {
    setBusy(key);
    await attempt(async () => { await fn(); await reload(); }, ok);
    setBusy('');
  }
  const status = (value, extra = {}) => () => api.post(`${base}/status`, { status: value, ...extra });
  const B = (key, cls, label, onClick) => <Btn key={key} busy={busy === key} className={`btn ${cls}`} onClick={onClick}>{label}</Btn>;

  function cancel() {
    const fresh = s === 'new' || s === 'no_answer';
    const reason = prompt(fresh ? 'سبب الرفض/الإلغاء (يظهر للعميل):' : 'سبب إلغاء الطلب (يظهر للعميل):', '');
    if (reason !== null) run('cancel', status(fresh ? 'rejected' : 'cancelled', { reason }), 'تم');
  }
  const edit = () => B('edit', 'btn-ghost', '✏️ تعديل السعر', () => setMode('edit'));
  const stop = () => B('cancel', 'btn-bad', 'إلغاء', cancel);
  let hint = '', buttons = <span style={muted}>الطلب مغلق ({STATUS[s]})</span>;
  if (s === 'new' || s === 'no_answer') {
    hint = s === 'no_answer' ? '⚠️ آخر محاولة: العميل لم يرد. أعد الاتصال.' : '☎️ اتصل بالعميل لتأكيد الطلب والعنوان' + (o.type === 'delivery' ? ' وتحديد رسوم التوصيل' : '') + (o.payment_method === 'instapay' ? ' وإتمام دفع InstaPay' : '') + '.';
    buttons = [B('confirm', 'btn-ok btn-lg', '✅ تأكيد بعد المكالمة', () => setMode('confirm')), B('noans', 'btn-ghost', '📵 لم يرد', () => run('noans', () => api.post(`${base}/call`, { result: 'no_answer' }), 'تم تسجيل المحاولة')), B('cancel', 'btn-bad', '🚫 رفض الطلب', cancel)];
  } else if (s === 'confirmed') {
    hint = insta ? '⏳ بانتظار تحويل InstaPay — سجّل الدفع عند استلامه ليبدأ التجهيز.' : 'تم التأكيد. جاهز لبدء التجهيز.';
    buttons = [insta ? B('paid', 'btn-ok btn-lg', '💰 تم استلام الدفع (يبدأ التجهيز)', () => run('paid', () => api.post(`${base}/payment-received`), 'تم تسجيل الدفع')) : B('prep', 'btn-primary btn-lg', '🔥 بدء التجهيز', () => run('prep', status('preparing'), 'بدأ التجهيز')), edit(), stop()];
  } else if (s === 'preparing') {
    buttons = [o.type === 'delivery' ? B('out', 'btn-info btn-lg', '🛵 خرج للتوصيل', () => run('out', status('out_for_delivery'), 'خرج للتوصيل')) : B('ready', 'btn-info btn-lg', '🏬 جاهز للاستلام', () => run('ready', status('ready_for_pickup'), 'جاهز للاستلام')), edit(), stop()];
  } else if (s === 'out_for_delivery' || s === 'ready_for_pickup') {
    buttons = [B('done', 'btn-ok btn-lg', '🎉 تم التسليم وتحصيل المبلغ', () => run('done', status('completed'), 'تم التسليم')), edit(), stop()];
  }
  return <><h4>الإجراءات</h4>{hint && <div className="alert info" style={{ marginBottom: '.6rem' }}>{hint}</div>}<div className="actions">{buttons}</div></>;
}

const checkStyle = { display: 'flex', gap: '.5rem', alignItems: 'center', fontWeight: 700 };

function ConfirmForm({ order: o, done, back }) {
  const insta = o.payment_method === 'instapay';
  const { busy, error, submit } = useSubmit(async (d) => {
    await api.post(`/admin/orders/${o.id}/confirm`, { ...d, paymentReceived: !!d.paymentReceived, startPreparing: !!d.startPreparing });
    toast('تم التأكيد وإرسال إيميل للعميل', 'ok');
    done();
  });
  return (
    <>
      <h4>تأكيد الطلب بعد المكالمة</h4>
      <form noValidate onSubmit={submit}>
        <div className="grid2">
          {o.type === 'delivery' && <F label="رسوم التوصيل (ج) — حسب عنوان العميل" name="deliveryFee" type="number" min="0" step="1" required autoFocus />}
          <F label="الوقت المتوقع (دقيقة)" name="etaMinutes" type="number" min="1" max="600" placeholder="45" />
          <F label="تعديل على السعر (+/−)" name="adjustment" type="number" step="1" placeholder="0" />
          <F label="سبب التعديل" name="adjustmentNote" maxLength={200} placeholder="خصم ودي…" />
        </div>
        <F label="ملاحظة داخلية" name="adminNote" maxLength={500} />
        {insta && <label style={{ ...checkStyle, marginBottom: '.5rem' }}><input type="checkbox" name="paymentReceived" /> تم استلام الدفع عبر InstaPay</label>}
        <label style={checkStyle}><input type="checkbox" name="startPreparing" defaultChecked={!insta} /> ابدأ التجهيز فورًا</label>
        <div className="err-msg">{error}</div>
        <div className="actions"><Btn busy={busy} className="btn btn-ok btn-lg">تأكيد وإرسال للعميل</Btn><button type="button" className="btn btn-ghost" onClick={back}>رجوع</button></div>
      </form>
    </>
  );
}

function EditForm({ order: o, done, back }) {
  const { busy, error, submit } = useSubmit(async (d) => { await api.patch('/admin/orders/' + o.id, d); toast('تم الحفظ', 'ok'); done(); });
  return (
    <>
      <h4>تعديل السعر</h4>
      <form noValidate onSubmit={submit}>
        <div className="grid2">
          {o.type === 'delivery' && <F label="رسوم التوصيل" name="deliveryFee" type="number" min="0" defaultValue={o.delivery_fee ?? 0} />}
          <F label="تعديل (+/−)" name="adjustment" type="number" defaultValue={o.adjustment || 0} />
          <F label="سبب التعديل" name="adjustmentNote" defaultValue={o.adjustment_note || ''} />
          <F label="الوقت المتوقع (دقيقة)" name="etaMinutes" type="number" defaultValue={o.eta_minutes || ''} />
        </div>
        <F label="ملاحظة داخلية" name="adminNote" defaultValue={o.admin_note || ''} />
        <div className="err-msg">{error}</div>
        <div className="actions"><Btn busy={busy} className="btn btn-dark">حفظ (وإبلاغ العميل بالسعر الجديد)</Btn><button type="button" className="btn btn-ghost" onClick={back}>رجوع</button></div>
      </form>
    </>
  );
}
