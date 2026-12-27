import { useEffect, useState } from 'react';
import { closeCart, quoteCart } from '@/client/app.js';
import { cart, cartTotals, lineView } from '@/client/store.js';
import { emojiFor, img, money, toast } from '@/client/ui.js';
import { useStore } from './useStore';

function Line({ line, index }) {
  const v = lineView(line);
  if (!v) return null;
  const sub = [v.variant?.name, ...v.extras.map((e) => '+ ' + e.name), line.note && '📝 ' + line.note].filter(Boolean).join(' · ');
  const sale = v.total < v.origTotal;
  return (
    <div className="cl">
      <div className="th">{v.item.image_url ? <img src={img(v.item.image_url, 150)} alt="" /> : emojiFor(v.cat.name)}</div>
      <div>
        <h4>{v.item.name}</h4>
        {sub && <small>{sub}</small>}
        <div className={`price ${sale ? 'sale' : ''}`} style={{ fontSize: '1rem' }}>{sale && <del>{money(v.origTotal)}</del>}{money(v.total)}</div>
        <button className="rm" onClick={() => cart.remove(index)}>حذف</button>
      </div>
      <div className="stepper" style={{ flexDirection: 'column-reverse' }}>
        <button aria-label="نقص" onClick={() => cart.setQty(index, line.qty - 1)}>−</button>
        <b>{line.qty}</b>
        <button aria-label="زيادة" onClick={() => cart.setQty(index, line.qty + 1)}>+</button>
      </div>
    </div>
  );
}

const Row = ({ label, value, total, discount }) => (
  <div className={`sum-row ${total ? 'total' : ''}`} style={discount ? { color: 'var(--ok)' } : undefined}>
    <span className={total || discount ? undefined : 'mut'}>{label}</span><span>{value}</span>
  </div>
);

export default function CartDrawer({ open }) {
  const state = useStore();
  const totals = cartTotals();
  const [code, setCode] = useState(state.coupon || '');
  const [quote, setQuote] = useState(null);
  const [applying, setApplying] = useState(false);
  const signature = JSON.stringify([state.cart, state.coupon]);

  // حساب الكوبون من السيرفر
  useEffect(() => {
    setQuote(null);
    setCode(state.coupon || '');
    if (!open || !state.coupon || !state.cart.length) return;
    let stale = false;
    quoteCart().then(
      (q) => !stale && setQuote(q),
      (e) => { if (!stale) { cart.setCoupon(null); toast(e.message, 'err'); } },
    );
    return () => { stale = true; };
  }, [signature, open]); // eslint-disable-line react-hooks/exhaustive-deps

  async function apply() {
    const value = code.trim().toUpperCase();
    if (!value) return cart.setCoupon(null);
    setApplying(true);
    try {
      cart.setCoupon(value);
      const q = await quoteCart();
      toast(`تم تطبيق الكود — خصم ${money(q.coupon_discount)}`, 'ok');
    } catch (e) {
      cart.setCoupon(null);
      toast(e.message, 'err');
    } finally {
      setApplying(false);
    }
  }

  const coupon = quote?.coupon_discount ? quote : null;
  const empty = !state.cart.length;
  return (
    <>
      <div className={`overlay ${open ? 'on' : ''}`} onClick={closeCart} />
      <aside className={`drawer ${open ? 'on' : ''}`} role="dialog" aria-label="السلة">
        <header><h3>🛒 سلتك</h3><button className="icon-btn" aria-label="إغلاق" style={{ color: 'var(--gold2)' }} onClick={closeCart}>✕</button></header>
        <div className="lines">
          {empty ? (
            <div className="empty">
              <div className="big">🛒</div><h3>السلة فاضية</h3><p>ابدأ بإضافة أصناف من المنيو</p>
              <p style={{ marginTop: '1rem' }}><a className="btn btn-primary" href="/menu">تصفح المنيو</a></p>
            </div>
          ) : state.cart.map((l, i) => <Line key={i} line={l} index={i} />)}
        </div>
        <footer hidden={empty}>
          <div className="coupon">
            <input className="field" placeholder="كود الخصم" maxLength={40} dir="ltr" style={{ textTransform: 'uppercase' }} value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && apply()} />
            <button className="btn btn-dark btn-sm" disabled={applying} onClick={apply}>{applying ? <span className="spin" /> : 'تطبيق'}</button>
          </div>
          <div>
            <Row label="إجمالي الأصناف" value={money(coupon ? coupon.subtotal - coupon.items_discount : totals.subtotal)} />
            {coupon ? <Row discount label={`كوبون ${coupon.coupon_code}`} value={`− ${money(coupon.coupon_discount)}`} />
              : totals.discount > 0 && <Row discount label="خصومات" value={`− ${money(totals.discount)}`} />}
            <Row total label="الإجمالي" value={money(coupon ? coupon.total : totals.net)} />
            <p className="mut" style={{ fontSize: '.82rem', marginTop: '.3rem' }}>رسوم التوصيل تُحدد بعد مكالمة المطعم</p>
          </div>
          <a className="btn btn-primary btn-block btn-lg" href="/checkout" style={{ marginTop: '.8rem' }}>متابعة الطلب</a>
        </footer>
      </aside>
    </>
  );
}
