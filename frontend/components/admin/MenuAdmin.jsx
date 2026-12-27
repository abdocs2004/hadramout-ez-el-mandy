import { useRef, useState } from 'react';
import { api } from '@/client/api.js';
import { confirmBox, emojiFor, img, toast } from '@/client/ui.js';
import { reactModal } from '../reactModal';
import { F } from '../Spin';
import { attempt, Check, Empty, FormModal, fromLocal, Loading, Switch, toLocal, Uploader, useLoad } from './ui';

const danger = { borderColor: 'var(--bad)', color: 'var(--bad)' };
const cleanDiscount = (d) => ({ ...d, discount_starts: fromLocal(d.discount_starts), discount_ends: fromLocal(d.discount_ends) });
const move = (list, i, step) => { const next = [...list]; [next[i], next[i + step]] = [next[i + step], next[i]]; return next; };

function Discount({ value: x }) {
  return (
    <div className="sec" style={{ background: '#fff8ee' }}>
      <h4>🏷️ خصم</h4>
      <div className="grid2">
        <F label="نوع الخصم" as="select" name="discount_type" defaultValue={x.discount_type || ''}><option value="">بدون خصم</option><option value="percent">نسبة %</option><option value="amount">مبلغ ثابت (ج)</option></F>
        <F label="قيمة الخصم" name="discount_value" type="number" step="0.01" min="0" defaultValue={x.discount_value ?? ''} />
        <F label="يبدأ (اختياري)" type="datetime-local" name="discount_starts" defaultValue={toLocal(x.discount_starts)} />
        <F label="ينتهي (اختياري)" type="datetime-local" name="discount_ends" defaultValue={toLocal(x.discount_ends)} />
      </div>
      <F label="نص الشارة (مثال: خصم 30%)" name="discount_label" maxLength={60} defaultValue={x.discount_label || ''} />
    </div>
  );
}

function CategoryForm({ category: c, done }) {
  async function save(d) {
    const body = { ...cleanDiscount(d), is_active: !!d.is_active };
    await (c.id ? api.put('/admin/categories/' + c.id, body) : api.post('/admin/categories', body));
    toast('تم الحفظ', 'ok');
    done();
  }
  return (
    <FormModal title={c.id ? 'تعديل التصنيف' : 'تصنيف جديد'} onSave={save}>
      <F label="الاسم" name="name" defaultValue={c.name || ''} required maxLength={120} />
      <F label="وصف قصير (اختياري)" name="description" defaultValue={c.description || ''} maxLength={300} />
      <div className="form-row"><label>صورة التصنيف (اختياري)</label><Uploader name="image_url" value={c.image_url} /></div>
      <Check name="is_active" on={c.id ? c.is_active : 1} style={{ marginBottom: '1rem' }}>ظاهر في الموقع</Check>
      <Discount value={c} />
    </FormModal>
  );
}

function Repeater({ rows, setRows, placeholder, add }) {
  const nextKey = useRef(rows.length);
  const change = (key, field, value) => setRows(rows.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  return (
    <>
      <div>
        {rows.map((r) => (
          <div key={r.key} className="rep">
            <input className="field" placeholder={placeholder} value={r.name} onChange={(e) => change(r.key, 'name', e.target.value)} />
            <input className="field" type="number" min="0" step="1" placeholder="السعر" value={r.price} onChange={(e) => change(r.key, 'price', e.target.value)} />
            <button type="button" className="btn btn-ghost btn-sm" title="حذف" onClick={() => setRows(rows.filter((x) => x.key !== r.key))}>✕</button>
          </div>
        ))}
      </div>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRows([...rows, { key: nextKey.current++, name: '', price: '' }])}>{add}</button>
    </>
  );
}

const toRows = (list, price) => (list || []).map((v, key) => ({ key, id: v.id, name: v.name, price: price(v) ?? '' }));
const fromRows = (rows) => rows.map((r) => ({ id: r.id || undefined, name: r.name.trim(), price: String(r.price) })).filter((r) => r.name);

function ItemForm({ item: it, categories, done }) {
  const isNew = !it.id;
  const [variants, setVariants] = useState(() => toRows(it.variants, (v) => v.original));
  const [extras, setExtras] = useState(() => toRows(it.extras, (v) => v.price));
  async function save(d) {
    const body = { ...cleanDiscount(d), is_available: !!d.is_available, is_featured: !!d.is_featured, variants: fromRows(variants), extras: fromRows(extras) };
    await (isNew ? api.post('/admin/items', body) : api.put('/admin/items/' + it.id, body));
    toast('تم حفظ الصنف', 'ok');
    done();
  }
  return (
    <FormModal title={isNew ? 'صنف جديد' : 'تعديل: ' + it.name} onSave={save} submit="حفظ الصنف" buttonClass="btn btn-primary btn-block btn-lg">
      <div className="grid2">
        <F label="اسم الصنف" name="name" defaultValue={it.name || ''} required maxLength={160} />
        <F label="التصنيف" as="select" name="category_id" defaultValue={it.category_id}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</F>
      </div>
      <F label="الوصف" as="textarea" name="description" rows={2} maxLength={600} defaultValue={it.description || ''} />
      <div className="form-row"><label>صورة الصنف</label><Uploader name="image_url" value={it.image_url} /></div>
      <div className="sec">
        <h4>💵 السعر</h4>
        <F label="سعر الصنف (ج) — لو الصنف ليس له أحجام" name="base_price" type="number" min="0" step="1" defaultValue={it.raw_base_price ?? ''} />
        <label style={{ fontWeight: 700, display: 'block', marginBottom: '.4rem' }}>الأحجام (ربع/نص/كامل…) <small style={{ color: 'var(--muted)' }}>— لو أضفت حجمًا، يُتجاهل السعر الأساسي</small></label>
        <Repeater rows={variants} setRows={setVariants} placeholder="الحجم (ربع / نص / كامل)" add="+ حجم" />
      </div>
      <div className="sec"><h4>➕ إضافات اختيارية</h4><Repeater rows={extras} setRows={setExtras} placeholder="اسم الإضافة" add="+ إضافة" /></div>
      <div className="grid2">
        <Check name="is_available" on={isNew ? 1 : it.is_available}>متاح للطلب</Check>
        <Check name="is_featured" on={it.is_featured}>⭐ صنف مميز (يظهر في الرئيسية)</Check>
      </div>
      <div style={{ marginTop: '.8rem' }}><F label="وقت التحضير بالدقائق (اختياري)" name="prep_minutes" type="number" min="1" defaultValue={it.prep_minutes || ''} /></div>
      <Discount value={it} />
    </FormModal>
  );
}

export default function MenuAdmin() {
  const { data, error, reload } = useLoad(async () => (await api.get('/admin/menu')).categories);
  const [selected, setSelected] = useState(() => +sessionStorage.getItem('hz_mcat'));
  if (!data) return <Loading error={error} />;
  const cats = data;
  const c = cats.find((x) => x.id === selected) || cats[0];
  const select = (id) => { setSelected(id); sessionStorage.setItem('hz_mcat', id); };
  const form = (render) => reactModal((close) => render(() => { close(); reload(); }), { cls: 'xl' });
  const editCategory = (cat) => form((done) => <CategoryForm category={cat} done={done} />);
  const editItem = (item) => form((done) => <ItemForm item={item} categories={cats} done={done} />);
  const reorder = (type, list, i, step) => {
    if (i + step < 0 || i + step >= list.length) return;
    attempt(async () => { await api.post('/admin/reorder', { type, ids: move(list, i, step).map((x) => x.id) }); await reload(); });
  };

  async function removeCategory() {
    if (await confirmBox(`حذف التصنيف "${c.name}"${c.items.length ? ' وكل أصنافه (' + c.items.length + ')' : ''}؟`, { ok: 'حذف', danger: true })) {
      attempt(async () => { await api.del(`/admin/categories/${c.id}?force=1`); await reload(); }, 'تم الحذف');
    }
  }
  async function removeItem(it) {
    if (await confirmBox(`حذف "${it.name}"؟`, { ok: 'حذف', danger: true })) attempt(async () => { await api.del('/admin/items/' + it.id); await reload(); }, 'تم الحذف');
  }
  async function toggle(it, value) {
    await attempt(() => api.patch(`/admin/items/${it.id}/availability`, { is_available: value }), value ? 'الصنف متاح' : 'الصنف غير متاح الآن');
    reload();
  }

  return (
    <div className="mgrid">
      <aside className="catlist">
        <div style={{ padding: '.4rem' }}><button className="btn btn-primary btn-block btn-sm" onClick={() => editCategory({})}>+ تصنيف جديد</button></div>
        {cats.map((cat, i) => (
          <div key={cat.id} className={`catrow ${cat.id === c?.id ? 'on' : ''}`} onClick={() => select(cat.id)}>
            <span className="cn">{emojiFor(cat.name)} {cat.name} {cat.is_active ? null : <small>(مخفي)</small>}{cat.discount_type ? ' 🏷️' : ''}</span>
            <small>{cat.items.length}</small>
            <button className="mini" title="أعلى" onClick={(e) => { e.stopPropagation(); reorder('categories', cats, i, -1); }}>▲</button>
            <button className="mini" title="أسفل" onClick={(e) => { e.stopPropagation(); reorder('categories', cats, i, 1); }}>▼</button>
          </div>
        ))}
      </aside>
      <section>
        {!c ? <Empty>أضف تصنيفًا للبدء</Empty> : (
          <>
            <div className="row-between" style={{ marginBottom: '1rem' }}>
              <div>
                <h2 style={{ fontFamily: 'var(--font-d)' }}>{emojiFor(c.name)} {c.name}</h2>
                <small style={{ color: 'var(--muted)' }}>{c.items.length} صنف{c.discount_type ? ` · 🏷️ خصم على التصنيف: ${c.discount_value}${c.discount_type === 'percent' ? '%' : ' ج'}` : ''}</small>
              </div>
              <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>
                <button className="btn btn-ghost btn-sm" onClick={() => editCategory(c)}>✏️ تعديل التصنيف والخصم</button>
                <button className="btn btn-ghost btn-sm" style={danger} onClick={removeCategory}>حذف</button>
                <button className="btn btn-primary" onClick={() => editItem({ category_id: c.id })}>+ صنف جديد</button>
              </div>
            </div>
            {!c.items.length && <Empty>لا توجد أصناف. أضف أول صنف 👆</Empty>}
            {c.items.map((it, i) => (
              <div key={it.id} className="irow">
                <div className="th">{it.image_url ? <img src={img(it.image_url, 120)} alt="" /> : emojiFor(c.name)}</div>
                <div>
                  <h4>{it.name} {it.is_featured ? '⭐' : ''} {it.discount_type && <span className="pill-sm p">خصم</span>}</h4>
                  <small>{it.variants.length ? it.variants.map((v) => v.name + ' ' + v.original).join(' · ') : (it.raw_base_price ?? '—') + ' ج'}{it.extras.length ? ` · ${it.extras.length} إضافة` : ''}</small>
                </div>
                <Switch title="متاح" checked={!!it.is_available} onChange={(e) => toggle(it, e.target.checked)} />
                <div className="acts" style={{ display: 'flex', gap: '.3rem' }}>
                  <button className="btn btn-ghost btn-sm" onClick={() => reorder('items', c.items, i, -1)}>▲</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => reorder('items', c.items, i, 1)}>▼</button>
                  <button className="btn btn-dark btn-sm" onClick={() => editItem(it)}>تعديل</button>
                  <button className="btn btn-ghost btn-sm" style={danger} onClick={() => removeItem(it)}>حذف</button>
                </div>
              </div>
            ))}
          </>
        )}
      </section>
    </div>
  );
}
