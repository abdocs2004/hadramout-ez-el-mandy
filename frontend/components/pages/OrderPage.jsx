import { useEffect, useState } from 'react';
import { api } from '@/client/api.js';
import { confirmBox, fmtDate, money, PAY, PAYM, STATUS, toast, TYPE } from '@/client/ui.js';
import { Btn } from '../Spin';
import { useSubmit } from '../useSubmit';

const CLOSED = ['cancelled', 'rejected'];
const muted = { color: 'var(--muted)' };
const stepsFor = (o) => [['new', '📝', 'استلمنا طلبك'], ['confirmed', '☎️', 'تم التأكيد'], ['preparing', '🔥', 'جاري التجهيز'],
  o.type === 'delivery' ? ['out_for_delivery', '🛵', 'خرج للتوصيل'] : ['ready_for_pickup', '🏬', 'جاهز للاستلام'], ['completed', '🎉', 'تم التسليم']];

function Message({ o }) {
  if (o.status === 'new' || o.status === 'no_answer') return <div className="alert warn">📞 <div><b>سيتم التواصل معك من قبل المطعم</b> لتأكيد الطلب{o.type === 'delivery' ? ' والعنوان وتحديد رسوم التوصيل' : ''}{o.payment_method === 'instapay' ? ' وإجراء الدفع عبر InstaPay' : ''}. لن يبدأ التجهيز قبل التأكيد.</div></div>;
  if (o.status === 'confirmed' && o.payment_status === 'awaiting') return <div className="alert info">⏳ تم تأكيد طلبك، وبانتظار إتمام الدفع عبر InstaPay وسيبدأ التجهيز فورًا بعده.</div>;
  if (o.status === 'preparing' && o.payment_method === 'instapay') return <div className="alert ok">✅ تم الدفع وجاري تجهيز طلبك الآن.</div>;
  if (o.status === 'completed') return <div className="alert ok">🤍 بالهنا والشفا!</div>;
  if (CLOSED.includes(o.status)) return <div className="alert bad">{o.status === 'rejected' ? 'نعتذر، تعذّر تنفيذ الطلب.' : 'تم إلغاء الطلب.'} {o.cancel_reason ? 'السبب: ' + o.cancel_reason : ''}</div>;
  return null;
}

function ReviewForm({ code, onSent }) {
  const { busy, submit } = useSubmit(async (d) => {
    if (!d.rating) return toast('اختر عدد النجوم', 'err');
    try { await api.post(`/orders/${code}/review`, { rating: +d.rating, body: d.body }); toast('شكرًا لتقييمك! سيظهر بعد المراجعة', 'ok'); onSent(); } catch (e) { toast(e.message, 'err'); }
  });
  return (
    <div className="card" style={{ marginTop: '1.5rem', maxWidth: 560 }}>
      <h3 style={{ textAlign: 'center' }}>قيّم تجربتك ⭐</h3>
      <form onSubmit={submit}>
        <div className="star-input" style={{ margin: '.6rem 0' }}>
          {[5, 4, 3, 2, 1].map((n) => [<input key={`i${n}`} type="radio" name="rating" id={`st${n}`} value={n} />, <label key={`l${n}`} htmlFor={`st${n}`} title={String(n)}>★</label>])}
        </div>
        <textarea className="field" name="body" rows={3} maxLength={800} placeholder="احكيلنا عن تجربتك (اختياري)" />
        <Btn busy={busy} className="btn btn-primary btn-block" style={{ marginTop: '.8rem' }}>إرسال التقييم</Btn>
      </form>
    </div>
  );
}

const Row = ({ label, children, style, total }) => <div className={`sum-row ${total ? 'total' : ''}`} style={style}><span className={style || total ? undefined : 'mut'}>{label}</span>{children}</div>;

export default function OrderPage({ code, initial, isNew, settings }) {
  const [data, setData] = useState(initial);
  const [justPlaced, setJustPlaced] = useState(isNew);
  const [reviewed, setReviewed] = useState(initial.has_review);
  const o = data.order;
  const closed = CLOSED.includes(o.status);

  async function refresh() {
    try {
      const next = await api.get('/orders/' + code);
      if (next.order.status !== o.status || next.order.updated_at !== o.updated_at) { setData(next); setReviewed(next.has_review); setJustPlaced(false); }
    } catch {}
  }
  useEffect(() => {
    if (closed || o.status === 'completed') return;
    const timer = setInterval(() => !document.hidden && refresh(), 15000);
    return () => clearInterval(timer);
  });
  useEffect(() => {
    if (isNew) window.confetti?.({ particleCount: 140, spread: 80, origin: { y: 0.35 }, colors: ['#d9a441', '#d9531e', '#4a2616', '#f0c36a'] });
  }, [isNew]);

  async function cancel() {
    if (!(await confirmBox('تأكيد إلغاء الطلب؟', { ok: 'نعم، ألغِ الطلب', danger: true }))) return;
    try { await api.post(`/orders/${code}/cancel`); toast('تم إلغاء الطلب', 'ok'); refresh(); } catch (e) { toast(e.message, 'err'); }
  }

  const steps = stepsFor(o);
  const cur = Math.max(0, steps.findIndex((s) => s[0] === (o.status === 'no_answer' ? 'new' : o.status)));
  const a = o.address || {};
  const events = [...o.events].reverse().filter((e) => e.status || e.payment_status || (e.note && !/محاولة اتصال|تفاصيل بعد/.test(e.note)));
  const provisional = o.type === 'delivery' && o.delivery_fee == null;

  return (
    <div className="container page" style={{ maxWidth: 980 }}>
      {justPlaced ? (
        <div className="confetti-msg"><div className="big">🎉</div><h1 className="page-title">تم استلام طلبك!</h1><p style={muted}>رقم طلبك <b dir="ltr">{o.code}</b></p></div>
      ) : (
        <><h1 className="page-title">طلب <span dir="ltr">{o.code}</span> <span className={`status s-${o.status}`}>{STATUS[o.status]}</span></h1><p style={muted}>{fmtDate(o.created_at)}</p></>
      )}
      <Message o={o} />
      {!closed && (
        <div className="steps">
          <div className="bar" style={{ width: `${(cur / (steps.length - 1)) * 88}%` }} />
          {steps.map((s, i) => <div key={s[0]} className={`step ${i < cur ? 'done' : i === cur ? 'now' : ''}`}><div className="c">{i < cur ? '✓' : s[1]}</div>{s[2]}</div>)}
        </div>
      )}
      {o.eta_minutes > 0 && !closed && o.status !== 'completed' && <p style={{ textAlign: 'center', fontWeight: 700 }}>⏱️ الوقت المتوقع: حوالي {o.eta_minutes} دقيقة</p>}
      <div className="grid2" style={{ marginTop: '1.5rem', alignItems: 'start' }}>
        <div className="card">
          <h3 style={{ marginBottom: '.6rem' }}>تفاصيل الطلب</h3>
          <table className="tbl"><tbody>
            {o.items.map((i, k) => (
              <tr key={k}>
                <td>{i.name}{i.variant_name ? ` (${i.variant_name})` : ''}
                  {i.extras.length > 0 && <><br /><small style={muted}>+ {i.extras.map((e) => e.name).join('، ')}</small></>}
                  {i.note && <><br /><small style={muted}>📝 {i.note}</small></>}
                </td>
                <td>× {i.qty}</td><td style={{ textAlign: 'end' }}>{money(i.line_total)}</td>
              </tr>
            ))}
          </tbody></table>
          <div style={{ marginTop: '.8rem' }}>
            <Row label="إجمالي الأصناف"><span>{money(o.subtotal - o.items_discount)}</span></Row>
            {o.coupon_discount > 0 && <Row label={`كوبون ${o.coupon_code}`} style={{ color: 'var(--ok)' }}><span>− {money(o.coupon_discount)}</span></Row>}
            {o.type === 'delivery' && <Row label="التوصيل"><span>{o.delivery_fee == null ? 'يُحدد بعد المكالمة' : money(o.delivery_fee)}</span></Row>}
            {!!o.adjustment && <Row label={o.adjustment_note || 'تعديل'}><span>{o.adjustment > 0 ? '+' : '−'} {money(Math.abs(o.adjustment))}</span></Row>}
            <Row total label={provisional ? 'الإجمالي المبدئي' : 'الإجمالي'}><span>{money(o.total)}</span></Row>
          </div>
        </div>
        <div style={{ display: 'grid', gap: '1rem' }}>
          <div className="card">
            <h3 style={{ marginBottom: '.6rem' }}>المعلومات</h3>
            <Row label="النوع"><b>{TYPE[o.type]}</b></Row>
            <Row label="الدفع"><b>{PAYM[o.payment_method]} — <span className={`status ${o.payment_status === 'paid' ? 'paid' : ''}`}>{PAY[o.payment_status]}</span></b></Row>
            <Row label="الموبايل"><b dir="ltr">{o.phone}</b></Row>
            {o.type === 'delivery' ? (
              <div style={{ marginTop: '.4rem' }}><span className="mut" style={muted}>العنوان:</span><br />
                {a.street}، عمارة {a.building}{a.floor ? '، الدور ' + a.floor : ''}{a.apartment ? '، شقة ' + a.apartment : ''}
                {a.landmark && <><br /><small style={muted}>{a.landmark}</small></>}
              </div>
            ) : <div style={{ marginTop: '.4rem' }}>🏬 {settings.address}</div>}
            {o.notes && <div style={{ marginTop: '.4rem' }}><span style={muted}>ملاحظاتك:</span> {o.notes}</div>}
          </div>
          <div className="card">
            <h3 style={{ marginBottom: '.6rem' }}>سجل الطلب</h3>
            <ul className="timeline">{events.map((e, k) => <li key={k}><b>{e.status ? STATUS[e.status] : e.payment_status === 'paid' ? 'تم استلام الدفع' : e.note}</b><br /><small>{fmtDate(e.created_at)}</small></li>)}</ul>
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: '.7rem', flexWrap: 'wrap', marginTop: '1.5rem' }}>
        {['new', 'no_answer'].includes(o.status) && <button className="btn btn-ghost" onClick={cancel}>إلغاء الطلب</button>}
        <a className="btn btn-dark" href={`tel:${settings.phone_primary}`}>📞 اتصل بالمطعم</a><a className="btn btn-ghost" href="/orders">كل طلباتي</a>
      </div>
      {o.status === 'completed' && !reviewed && <ReviewForm code={code} onSent={() => setReviewed(true)} />}
    </div>
  );
}
