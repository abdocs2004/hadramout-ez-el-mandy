// العروض (كوبونات وبانرات) + الحجوزات + التقييمات
import { useEffect, useState } from 'react';
import { api } from '@/client/api.js';
import { confirmBox, fmtDay, RES_TYPE, toast } from '@/client/ui.js';
import { bus } from '@/lib/admin.js';
import { reactModal } from '../reactModal';
import { F } from '../Spin';
import { attempt, Check, Empty, FormModal, fromLocal, Loading, Switch, toLocal, Uploader, useLoad } from './ui';

const bad = { color: 'var(--bad)' };

// عمليات CRUD مشتركة
function useResource(name) {
  const res = useLoad(async () => (await api.get('/admin/' + name)).rows);
  const edit = (Form, row, ok = 'تم الحفظ') => reactModal((close) => (
    <Form row={row} save={async (body) => {
      await (row.id ? api.put(`/admin/${name}/${row.id}`, body) : api.post('/admin/' + name, body));
      close(); toast(ok, 'ok'); res.reload();
    }} />
  ));
  const remove = async (id, question) => {
    if (await confirmBox(question, { ok: 'حذف', danger: true })) attempt(async () => { await api.del(`/admin/${name}/${id}`); await res.reload(); });
  };
  const toggle = async (id, body, ok = 'تم') => { await attempt(() => api.put(`/admin/${name}/${id}`, body), ok); res.reload(); };
  return { ...res, edit, remove, toggle };
}

const RowActions = ({ onEdit, onDelete }) => <><button className="btn btn-sm btn-dark" onClick={onEdit}>تعديل</button> <button className="btn btn-sm btn-ghost" style={bad} onClick={onDelete}>حذف</button></>;
const Dates = ({ row }) => <><F label="يبدأ" type="datetime-local" name="starts_at" defaultValue={toLocal(row.starts_at)} /><F label="ينتهي" type="datetime-local" name="ends_at" defaultValue={toLocal(row.ends_at)} /></>;
const withDates = (d) => ({ ...d, starts_at: fromLocal(d.starts_at), ends_at: fromLocal(d.ends_at), is_active: !!d.is_active });

function CouponForm({ row: c, save }) {
  return (
    <FormModal title={c.id ? 'تعديل كوبون' : 'كوبون جديد'} onSave={(d) => save(withDates(d))}>
      <div className="grid2">
        <F label="الكود" name="code" defaultValue={c.code || ''} dir="ltr" required maxLength={40} style={{ textTransform: 'uppercase' }} />
        <F label="النوع" as="select" name="type" defaultValue={c.type || 'percent'}><option value="percent">نسبة %</option><option value="amount">مبلغ ثابت</option></F>
        <F label="القيمة" name="value" type="number" step="0.01" min="0" defaultValue={c.value ?? ''} required />
        <F label="الحد الأدنى للطلب" name="min_order" type="number" min="0" defaultValue={c.min_order || 0} />
        <F label="أقصى خصم (ج) — للنسبة" name="max_discount" type="number" min="0" defaultValue={c.max_discount || ''} />
        <F label="أقصى عدد استخدامات" name="max_uses" type="number" min="1" defaultValue={c.max_uses || ''} />
        <Dates row={c} />
      </div>
      <F label="وصف" name="description" defaultValue={c.description || ''} maxLength={200} />
      <Check name="is_active" on={c.id ? c.is_active : 1} style={{ marginBottom: '1rem' }}>فعّال</Check>
    </FormModal>
  );
}

function Coupons() {
  const r = useResource('coupons');
  if (!r.data) return <Loading error={r.error} />;
  return (
    <>
      <div className="toolbar"><button className="btn btn-primary" onClick={() => r.edit(CouponForm, {})}>+ كوبون جديد</button></div>
      {r.data.length ? (
        <div className="wrap-x"><table className="t"><tbody>
          <tr><th>الكود</th><th>الخصم</th><th>الحد الأدنى</th><th>الاستخدام</th><th>الصلاحية</th><th>فعّال</th><th /></tr>
          {r.data.map((c) => (
            <tr key={c.id}>
              <td><b dir="ltr">{c.code}</b><br /><small>{c.description || ''}</small></td>
              <td>{c.value}{c.type === 'percent' ? '%' : ' ج'}{c.max_discount ? <><br /><small>حتى {c.max_discount} ج</small></> : null}</td>
              <td>{c.min_order || '—'}</td><td>{c.used_count}{c.max_uses ? ' / ' + c.max_uses : ''}</td>
              <td><small>{c.starts_at ? fmtDay(c.starts_at) : '—'} → {c.ends_at ? fmtDay(c.ends_at) : '—'}</small></td>
              <td><Switch checked={!!c.is_active} onChange={(e) => r.toggle(c.id, { is_active: e.target.checked })} /></td>
              <td><RowActions onEdit={() => r.edit(CouponForm, c)} onDelete={() => r.remove(c.id, 'حذف الكوبون؟')} /></td>
            </tr>
          ))}
        </tbody></table></div>
      ) : <Empty>لا توجد كوبونات</Empty>}
    </>
  );
}

function BannerForm({ row: b, save }) {
  return (
    <FormModal title={b.id ? 'تعديل البانر' : 'بانر جديد'} onSave={(d) => save(withDates(d))}>
      <F label="العنوان" name="title" defaultValue={b.title || ''} required maxLength={160} />
      <F label="نص فرعي" name="subtitle" defaultValue={b.subtitle || ''} maxLength={300} />
      <div className="grid2">
        <F label="نص الزر" name="button_text" defaultValue={b.button_text || ''} maxLength={60} />
        <F label="رابط الزر" name="link_url" defaultValue={b.link_url || '/menu'} dir="ltr" />
        <Dates row={b} />
      </div>
      <div className="form-row"><label>صورة (اختياري)</label><Uploader name="image_url" value={b.image_url} /></div>
      <Check name="is_active" on={b.id ? b.is_active : 1} style={{ marginBottom: '1rem' }}>ظاهر</Check>
    </FormModal>
  );
}

function Banners() {
  const r = useResource('banners');
  if (!r.data) return <Loading error={r.error} />;
  return (
    <>
      <div className="toolbar"><button className="btn btn-primary" onClick={() => r.edit(BannerForm, {})}>+ بانر جديد</button></div>
      {r.data.length ? r.data.map((b) => (
        <div key={b.id} className="irow" style={{ gridTemplateColumns: '90px 1fr auto auto' }}>
          <div className="th" style={{ width: 90 }}>{b.image_url ? <img src={b.image_url} alt="" /> : '🏷️'}</div>
          <div><h4>{b.title}</h4><small>{b.subtitle || ''}</small></div>
          <Switch checked={!!b.is_active} onChange={(e) => r.toggle(b.id, { is_active: e.target.checked })} />
          <div><RowActions onEdit={() => r.edit(BannerForm, b)} onDelete={() => r.remove(b.id, 'حذف البانر؟')} /></div>
        </div>
      )) : <Empty>لا توجد بانرات. البانر الفعّال يظهر في الرئيسية وأعلى المنيو.</Empty>}
    </>
  );
}

export function Offers() {
  const [tab, setTab] = useState('c');
  return (
    <>
      <div className="alert info">💡 <div>خصومات الأصناف والتصنيفات (مثل &quot;30% على الصواني&quot;) تُضبط من صفحة <a href="#/menu" style={{ color: 'var(--info)', fontWeight: 800 }}>المنيو</a> عبر &quot;تعديل التصنيف والخصم&quot;. هنا الكوبونات وبانرات العروض.</div></div>
      <div className="seg" style={{ marginBottom: '1rem' }}>
        <button className={tab === 'c' ? 'on' : ''} onClick={() => setTab('c')}>🎟️ الكوبونات</button>
        <button className={tab === 'b' ? 'on' : ''} onClick={() => setTab('b')}>🖼️ بانرات العروض</button>
      </div>
      {tab === 'c' ? <Coupons /> : <Banners />}
    </>
  );
}

const RES_TABS = [['new', 'جديدة'], ['confirmed', 'مؤكدة'], ['rejected', 'مرفوضة'], ['', 'الكل']];
const RES_STATE = { new: 'جديد', confirmed: 'مؤكد', rejected: 'مرفوض', cancelled: 'ملغي' };

export function Reservations() {
  const [status, setStatus] = useState('new');
  const { data, error, reload } = useLoad(async () => (await api.get('/admin/reservations?limit=100' + (status ? '&status=' + status : ''))).rows, [status]);
  useEffect(() => { bus.addEventListener('reservation', reload); return () => bus.removeEventListener('reservation', reload); }, [reload]);

  async function decide(r, value) {
    const note = prompt(value === 'confirmed' ? 'ملاحظة للعميل (اختياري):' : 'سبب الرفض / موعد بديل (يصل للعميل):', '');
    if (note !== null) attempt(async () => { await api.patch('/admin/reservations/' + r.id, { status: value, admin_note: note }); await reload(); }, 'تم');
  }
  return (
    <>
      <div className="seg" style={{ marginBottom: '1rem' }}>{RES_TABS.map(([k, t]) => <button key={k} className={status === k ? 'on' : ''} onClick={() => setStatus(k)}>{t}</button>)}</div>
      {!data ? <Loading error={error} /> : !data.length ? <Empty>لا توجد حجوزات</Empty> : (
        <div className="ocards">
          {data.map((r) => (
            <article key={r.id} className={`ocard s-${r.status === 'new' ? 'new' : r.status === 'confirmed' ? 'completed' : 'cancelled'}`} style={{ cursor: 'default' }}>
              <div className="row-between"><b>{{ table: '🍽️', birthday: '🎂', event: '🎉' }[r.type]} {RES_TYPE[r.type]}</b><span className={`pill-sm ${r.status === 'confirmed' ? 'ok' : r.status === 'new' ? 'w' : 'bad'}`}>{RES_STATE[r.status]}</span></div>
              <div style={{ margin: '.4rem 0' }}><b>{r.name}</b> <a href={`tel:${r.phone}`} dir="ltr" style={{ color: 'var(--info)', fontWeight: 700 }}>{r.phone}</a></div>
              <div>📅 {r.res_date} · 🕒 {r.res_time} · 👥 {r.guests} فرد</div>
              {r.occasion_name && <div>🎈 {r.occasion_name}</div>}
              {r.notes && <div style={{ color: 'var(--muted)' }}>📝 {r.notes}</div>}
              {r.admin_note && <div>🗒️ {r.admin_note}</div>}
              <div className="actions">
                <a className="btn btn-ok btn-sm" href={`tel:${r.phone}`}>📞</a>
                {r.status !== 'confirmed' && <button className="btn btn-sm btn-ok" onClick={() => decide(r, 'confirmed')}>تأكيد</button>}
                {r.status !== 'rejected' && <button className="btn btn-sm btn-bad" onClick={() => decide(r, 'rejected')}>رفض</button>}
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}

function ReviewForm({ row: r, save }) {
  return (
    <FormModal title={r.id ? 'تعديل تقييم' : 'تقييم جديد'} onSave={(d) => save({ ...d, is_published: !!d.is_published })}>
      <div className="grid2">
        <F label="اسم العميل" name="author" defaultValue={r.author || ''} required />
        <F label="التقييم" as="select" name="rating" defaultValue={r.rating || 5}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} ⭐</option>)}</F>
        <F label="المصدر" as="select" name="source" defaultValue={r.source || 'google'}><option value="google">Google</option><option value="site">الموقع</option><option value="facebook">Facebook</option></F>
        <F label="ملاحظة (مثل Local Guide)" name="source_note" defaultValue={r.source_note || ''} />
      </div>
      <F label="النص (يُعرض كما هو)" as="textarea" name="body" rows={4} defaultValue={r.body || ''} />
      <Check name="is_published" on={r.id ? r.is_published : 1} style={{ marginBottom: '1rem' }}>منشور في الموقع</Check>
    </FormModal>
  );
}

export function Reviews() {
  const r = useResource('reviews');
  return (
    <>
      <div className="toolbar"><button className="btn btn-primary" onClick={() => r.edit(ReviewForm, {}, 'تم')}>+ إضافة تقييم يدويًا</button><span style={{ color: 'var(--muted)' }}>التقييمات الجديدة من العملاء تنتظر موافقتك قبل ظهورها في الموقع.</span></div>
      {!r.data ? <Loading error={r.error} /> : !r.data.length ? <Empty>لا توجد تقييمات</Empty> : r.data.map((v) => (
        <div key={v.id} className="irow" style={{ gridTemplateColumns: '1fr auto auto' }}>
          <div>
            <h4>{v.author} <span className="stars">{'★'.repeat(v.rating)}{'☆'.repeat(5 - v.rating)}</span> {v.source === 'google' && <span className="pill-sm">Google</span>} {!v.is_published && <span className="pill-sm w">بانتظار الموافقة</span>}</h4>
            <small style={{ whiteSpace: 'pre-line' }}>{v.body || ''}</small>
          </div>
          <Switch title="منشور" checked={!!v.is_published} onChange={(e) => r.toggle(v.id, { is_published: e.target.checked }, e.target.checked ? 'تم النشر' : 'تم الإخفاء')} />
          <div><RowActions onEdit={() => r.edit(ReviewForm, v, 'تم')} onDelete={() => r.remove(v.id, 'حذف التقييم؟')} /></div>
        </div>
      ))}
    </>
  );
}
