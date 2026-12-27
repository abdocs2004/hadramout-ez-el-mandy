import { useState } from 'react';
import { flyToCart } from '@/client/app.js';
import { cart } from '@/client/store.js';
import { emojiFor, img, money, toast } from '@/client/ui.js';

export default function DishModal({ item: it, category: cat, onClose }) {
  const [variantId, setVariant] = useState(it.variants[it.variants.length > 2 ? 1 : 0]?.id ?? null);
  const [extraIds, setExtras] = useState([]);
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');

  const base = it.variants.find((v) => v.id === variantId)?.price ?? it.base_price?.price ?? 0;
  const extrasTotal = it.extras.filter((e) => extraIds.includes(e.id)).reduce((s, e) => s + e.price, 0);
  const toggle = (id) => setExtras((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  const step = (d) => setQty((q) => Math.min(50, Math.max(1, q + d)));

  function add(e) {
    cart.add({ itemId: it.id, variantId, extraIds, qty, note: note.trim() || null });
    flyToCart(e.currentTarget);
    toast(`تمت إضافة "${it.name}" للسلة`, 'ok');
    onClose();
  }

  return (
    <>
      <div className="m-art">
        {it.image_url ? (
          <img className="photo" src={img(it.image_url, 900)} alt={it.name} />
        ) : (
          <><img src="/img/logo-gold.png" alt="" style={{ width: '34%', opacity: 0.18 }} /><span className="emo" style={{ position: 'absolute' }}>{emojiFor(cat.name)}</span></>
        )}
      </div>
      <div className="m-body">
        <h3>{it.name}</h3>
        {it.description && <p style={{ color: 'var(--muted)' }}>{it.description}</p>}
        {it.variants.length > 0 && (
          <>
            <div className="opt-title">اختر الحجم <small>مطلوب</small></div>
            <div className="pills" role="radiogroup">
              {it.variants.map((v) => (
                <label key={v.id} className="pill">
                  <input type="radio" name="variant" checked={variantId === v.id} onChange={() => setVariant(v.id)} />
                  <span>{v.name} <small>{v.price < v.original && <><del>{v.original}</del> </>}{v.price} ج</small></span>
                </label>
              ))}
            </div>
          </>
        )}
        {it.extras.length > 0 && (
          <>
            <div className="opt-title">إضافات <small>اختياري</small></div>
            <div className="pills">
              {it.extras.map((x) => (
                <label key={x.id} className="pill">
                  <input type="checkbox" checked={extraIds.includes(x.id)} onChange={() => toggle(x.id)} />
                  <span>{x.name} <small>+{x.price} ج</small></span>
                </label>
              ))}
            </div>
          </>
        )}
        <div className="opt-title">ملاحظات على الطلب <small>اختياري</small></div>
        <textarea className="field" rows={2} maxLength={200} placeholder="مثال: من غير بصل" value={note} onChange={(e) => setNote(e.target.value)} />
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginTop: '1.2rem' }}>
          <div className="stepper">
            <button aria-label="نقص" onClick={() => step(-1)}>−</button><b>{qty}</b><button aria-label="زيادة" onClick={() => step(1)}>+</button>
          </div>
          <button className="btn btn-primary btn-lg" style={{ flex: 1 }} onClick={add}>أضف للسلة — {money((base + extrasTotal) * qty)}</button>
        </div>
      </div>
    </>
  );
}
