import { useEffect, useState } from 'react';
import { api } from '@/client/api.js';
import { cartPayload, navigate, quoteCart } from '@/client/app.js';
import { cart, state } from '@/client/store.js';
import { money, toast } from '@/client/ui.js';
import { Btn, F } from '../Spin';

const ADDRESS_KEYS = ['street', 'building', 'floor', 'apartment', 'landmark'];
const pick = (a) => Object.fromEntries(ADDRESS_KEYS.map((k) => [k, a?.[k] || '']));
const validPhone = (p) => /^(\+?20|0)?1[0125]\d{8}$/.test(String(p).replace(/[\s-]/g, '').replace(/[٠-٩]/g, (x) => '٠١٢٣٤٥٦٧٨٩'.indexOf(x)));

function Choice({ name, value, current, onChange, icon, title, note }) {
  return (
    <label>
      <input type="radio" name={name} value={value} checked={current === value} onChange={() => onChange(value)} />
      <span className="box"><span className="e">{icon}</span><span><b>{title}</b><small>{note}</small></span></span>
    </label>
  );
}
const Step = ({ title, children }) => <div className="card" style={{ marginBottom: '1rem' }}><h3 style={{ marginBottom: '.8rem' }}>{title}</h3>{children}</div>;

export default function CheckoutPage({ settings: s, user: u, addresses }) {
  const initial = addresses.find((a) => a.is_default) || addresses[0];
  const [type, setType] = useState('delivery');
  const [payment, setPayment] = useState('cash');
  const [saved, setSaved] = useState(initial ? String(initial.id) : '');
  const [address, setAddress] = useState(pick(initial));
  const [geo, setGeo] = useState(initial?.lat ? { lat: initial.lat, lng: initial.lng } : null);
  const [geoOk, setGeoOk] = useState(false);
  const [locating, setLocating] = useState(false);
  const [saveAddr, setSaveAddr] = useState(!addresses.length);
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const delivery = type === 'delivery';

  useEffect(() => {
    let stale = false;
    (async function load() {
      try {
        const q = await quoteCart();
        if (!stale) setQuote(q);
      } catch (e) {
        toast(e.message, 'err');
        if (/كود/.test(e.message)) { cart.setCoupon(null); load(); }
      }
    })();
    return () => { stale = true; };
  }, [type]);

  function chooseSaved(id) {
    const a = addresses.find((x) => String(x.id) === id);
    setSaved(id);
    setAddress(pick(a));
    if (a?.lat) setGeo({ lat: a.lat, lng: a.lng });
  }
  const addressField = (key, label, props) => <F label={label} id={key} value={address[key]} onChange={(e) => setAddress({ ...address, [key]: e.target.value })} {...props} />;

  function locate() {
    if (!navigator.geolocation) return toast('المتصفح لا يدعم تحديد الموقع', 'err');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { setGeo({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) }); setGeoOk(true); setLocating(false); },
      () => { toast('تعذر تحديد موقعك، اكتب العنوان يدويًا', 'err'); setLocating(false); },
      { timeout: 8000 },
    );
  }

  async function submit(e) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    setError('');
    if (!d.name.trim()) return setError('اكتب اسمك');
    if (!validPhone(d.phone)) return setError('رقم الموبايل غير صحيح');
    if (delivery && (!address.street.trim() || !address.building.trim())) return setError('اكتب الشارع ورقم العمارة');
    const body = {
      type, paymentMethod: payment, name: d.name, phone: d.phone, notes: d.notes, coupon: state.coupon, lines: cartPayload(),
      address: delivery ? { ...address, lat: geo?.lat, lng: geo?.lng } : undefined,
    };
    setSending(true);
    try {
      if (delivery && saveAddr && !saved) { try { await api.post('/auth/addresses', { ...body.address, label: 'المنزل' }); } catch {} }
      const r = await api.post('/orders', body);
      cart.clear();
      navigate(`/orders/${r.order.code}?new=1`);
    } catch (ex) {
      setError(ex.message);
      toast(ex.message, 'err');
      setSending(false);
    }
  }

  return (
    <div className="container page">
      <h1 className="page-title">إتمام الطلب</h1>
      {!s.accepting_orders && <div className="alert bad">⛔ {s.closed_message}</div>}
      <form className="checkout" noValidate onSubmit={submit}>
        <div>
          <Step title="1) طريقة الاستلام">
            <div className="choice">
              <Choice name="type" value="delivery" current={type} onChange={setType} icon="🛵" title="توصيل" note={`${s.delivery_area} فقط`} />
              <Choice name="type" value="pickup" current={type} onChange={setType} icon="🏬" title="استلام من الفرع" note={s.address} />
            </div>
          </Step>
          <Step title="2) بياناتك">
            <div className="grid2">
              <F label="الاسم" id="name" name="name" defaultValue={u.name} required maxLength={120} />
              <F label="رقم الموبايل" id="phone" name="phone" defaultValue={u.phone || ''} inputMode="tel" dir="ltr" placeholder="01012345678" required hint="هنتصل بيك على الرقم ده لتأكيد الطلب" />
            </div>
            <div hidden={!delivery}>
              <h4 style={{ margin: '.4rem 0 .6rem' }}>عنوان التوصيل (حدائق أكتوبر)</h4>
              {addresses.length > 0 && (
                <F label="عنوان محفوظ" id="saved" as="select" value={saved} onChange={(e) => chooseSaved(e.target.value)}>
                  <option value="">— عنوان جديد —</option>
                  {addresses.map((a) => <option key={a.id} value={a.id}>{a.label} — {a.street}، عمارة {a.building}</option>)}
                </F>
              )}
              <div className="grid2">
                {addressField('street', 'الشارع', { maxLength: 200, placeholder: 'اسم الشارع / المجاورة' })}
                {addressField('building', 'رقم العمارة', { maxLength: 60 })}
                {addressField('floor', 'الدور', { maxLength: 20 })}
                {addressField('apartment', 'رقم الشقة', { maxLength: 20 })}
              </div>
              {addressField('landmark', 'علامة مميزة (اختياري)', { maxLength: 200, placeholder: 'جنب صيدلية… / قدام مسجد…' })}
              <Btn type="button" busy={locating} className="btn btn-ghost btn-sm" onClick={locate}>📍 استخدم موقعي الحالي</Btn>{' '}
              {geoOk && <span className="hint">✅ تم حفظ موقعك لمساعدة الدليفري</span>}
              <div className="hint" style={{ marginTop: '.5rem' }}>اكتب عنوانك بالتفصيل (الشارع، العمارة، الدور، الشقة) — موظفنا هيحدد رسوم التوصيل حسب مكانك أثناء المكالمة.</div>
              <label style={{ display: 'flex', gap: '.5rem', marginTop: '.8rem', alignItems: 'center', fontWeight: 600 }}>
                <input type="checkbox" checked={saveAddr} onChange={(e) => setSaveAddr(e.target.checked)} /> احفظ العنوان في حسابي
              </label>
            </div>
          </Step>
          <Step title="3) طريقة الدفع">
            <div className="choice">
              <Choice name="paymentMethod" value="cash" current={payment} onChange={setPayment} icon="💵" title="كاش" note={delivery ? 'عند الاستلام' : 'عند الاستلام من الفرع'} />
              <Choice name="paymentMethod" value="instapay" current={payment} onChange={setPayment} icon="📱" title="InstaPay" note="دفع مسبق — المطعم هيتواصل معاك لإتمامه" />
            </div>
            <div style={{ marginTop: '1rem' }}><F label="ملاحظات على الطلب (اختياري)" as="textarea" id="notes" name="notes" rows={2} maxLength={500} placeholder="أي تعليمات إضافية" /></div>
          </Step>
          <div className="err-msg" role="alert">{error}</div>
        </div>
        <aside className="card sticky-sum">
          <h3 style={{ marginBottom: '.8rem' }}>ملخص الطلب</h3>
          {quote && (
            <>
              <div>{quote.lines.map((l, i) => <div key={i} className="sum-row"><span>{l.name}{l.variant_name ? ` (${l.variant_name})` : ''} × {l.qty}</span><span>{money(l.line_total)}</span></div>)}</div>
              <div style={{ marginTop: '.8rem' }}>
                <div className="sum-row"><span className="mut">إجمالي الأصناف</span><span>{money(quote.subtotal - quote.items_discount)}</span></div>
                {quote.coupon_discount > 0 && <div className="sum-row" style={{ color: 'var(--ok)' }}><span>كوبون {quote.coupon_code}</span><span>− {money(quote.coupon_discount)}</span></div>}
                <div className="sum-row"><span className="mut">التوصيل</span><span>{delivery ? <small>يُحدد بعد المكالمة</small> : 'بدون'}</span></div>
                <div className="sum-row total"><span>{delivery ? 'الإجمالي المبدئي' : 'الإجمالي'}</span><span>{money(quote.total)}</span></div>
                {delivery && quote.min_order > 0 && <small className="mut">الحد الأدنى للتوصيل {money(quote.min_order)}</small>}
              </div>
            </>
          )}
          <div className="alert info" style={{ margin: '1rem 0 0', fontSize: '.9rem' }}>📞 بعد إرسال الطلب، موظف من المطعم هيتواصل معاك لتأكيد الطلب{delivery && ' وتحديد رسوم التوصيل'}. مش هنبدأ التجهيز قبل التأكيد.</div>
          <Btn busy={sending} disabled={!s.accepting_orders} className="btn btn-primary btn-block btn-lg" style={{ marginTop: '1rem' }}>تأكيد وإرسال الطلب</Btn>
          <a href="/menu" className="btn btn-ghost btn-block btn-sm" style={{ marginTop: '.6rem' }}>+ إضافة أصناف</a>
        </aside>
      </form>
    </div>
  );
}
