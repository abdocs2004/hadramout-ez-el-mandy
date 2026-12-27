// العملاء + الرسائل + الفريق + الإعدادات + سجل النشاط
import { useEffect, useState } from 'react';
import { api } from '@/client/api.js';
import { ago, confirmBox, fmtDate, fmtDay, money, STATUS, toast } from '@/client/ui.js';
import { setSettings } from '@/lib/admin.js';
import { reactModal } from '../reactModal';
import { Btn, F } from '../Spin';
import { useSubmit } from '../useSubmit';
import { attempt, Check, Empty, FormModal, Loading, useLoad } from './ui';

const bad = { color: 'var(--bad)' };
const end = { textAlign: 'end' };

function CustomerCard({ data: d, done }) {
  const u = d.user;
  async function save(e) {
    e.preventDefault();
    const f = e.currentTarget;
    if (await attempt(() => api.patch('/admin/customers/' + u.id, { admin_note: f.admin_note.value, is_blocked: f.is_blocked.checked }), 'تم')) done();
  }
  return (
    <div className="m-body pad">
      <h3>{u.name}</h3>
      <div className="kv" style={{ margin: '.6rem 0' }}>
        <b>البريد</b><span dir="ltr" style={end}>{u.email} {u.email_verified ? '✅' : '⚠️'}</span>
        <b>الموبايل</b><span dir="ltr" style={end}><a href={`tel:${u.phone}`}>{u.phone || '—'}</a></span>
        <b>التسجيل</b><span>{fmtDate(u.created_at)}</span>
      </div>
      <div className="sec"><h4>العناوين ({d.addresses.length})</h4>{d.addresses.map((a, i) => <div key={i}>📍 {a.label}: {a.street}، عمارة {a.building}{a.apartment ? '، شقة ' + a.apartment : ''}</div>)}</div>
      <div className="sec">
        <h4>آخر الطلبات</h4>
        {d.orders.length ? d.orders.map((o) => (
          <a key={o.id} href={`#/orders/${o.id}`} className="row-between" style={{ padding: '.3rem 0', borderBottom: '1px dashed var(--line)' }}>
            <span dir="ltr">{o.code}</span><span className={`status s-${o.status}`}>{STATUS[o.status]}</span><b>{money(o.total)}</b>
          </a>
        )) : 'لا توجد طلبات'}
      </div>
      <form onSubmit={save}>
        <F label="ملاحظة داخلية" as="textarea" name="admin_note" rows={2} defaultValue={u.admin_note || ''} />
        <Check name="is_blocked" on={u.is_blocked}>حظر هذا العميل من الطلب</Check>
        <button className="btn btn-dark btn-block" style={{ marginTop: '1rem' }}>حفظ</button>
      </form>
    </div>
  );
}

export function Customers() {
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const { data, error, reload } = useLoad(() => api.get('/admin/customers?limit=60&q=' + encodeURIComponent(q)), [q]);
  useEffect(() => { const t = setTimeout(() => setQ(text.trim()), 300); return () => clearTimeout(t); }, [text]);
  const open = async (id) => {
    const d = await api.get('/admin/customers/' + id);
    reactModal((close) => <CustomerCard data={d} done={() => { close(); reload(); }} />);
  };
  return (
    <>
      <div className="toolbar"><input className="field" type="search" placeholder="بحث بالاسم / البريد / الموبايل" style={{ minWidth: 280 }} value={text} onChange={(e) => setText(e.target.value)} /></div>
      {!data ? <Loading error={error} /> : !data.rows.length ? <Empty>لا يوجد عملاء</Empty> : (
        <>
          <div className="wrap-x"><table className="t"><tbody>
            <tr><th>العميل</th><th>الموبايل</th><th>الطلبات</th><th>الإنفاق</th><th>تسجيل</th><th /></tr>
            {data.rows.map((u) => (
              <tr key={u.id} className="click" onClick={() => open(u.id)}>
                <td><b>{u.name}</b>{u.is_blocked ? <> <span className="pill-sm bad">محظور</span></> : null}<br /><small dir="ltr">{u.email}</small></td>
                <td dir="ltr">{u.phone || '—'}</td><td>{u.orders_count}</td><td>{money(u.spent)}</td><td><small>{fmtDay(u.created_at)}</small></td><td>›</td>
              </tr>
            ))}
          </tbody></table></div>
          <small style={{ color: 'var(--muted)' }}>{data.total} عميل</small>
        </>
      )}
    </>
  );
}

export function Messages() {
  const { data, error, reload } = useLoad(async () => (await api.get('/admin/messages')).rows);
  if (!data) return <Loading error={error} />;
  if (!data.length) return <Empty>لا توجد رسائل</Empty>;
  const run = (fn) => attempt(async () => { await fn(); await reload(); });
  return data.map((m) => (
    <div key={m.id} className="panel" style={m.is_read ? { opacity: 0.7 } : { borderInlineStart: '5px solid var(--ember)' }}>
      <div className="row-between"><b>{m.name}</b><small>{ago(m.created_at)}</small></div>
      <div style={{ margin: '.3rem 0', color: 'var(--info)' }} dir="ltr">{m.phone || ''} {m.email || ''}</div>
      <p style={{ whiteSpace: 'pre-line' }}>{m.message}</p>
      <div className="actions">
        {m.phone && <a className="btn btn-ok btn-sm" href={`tel:${m.phone}`}>📞 اتصال</a>}
        {m.email && <a className="btn btn-info btn-sm" href={`mailto:${m.email}`}>✉️ رد</a>}
        <button className="btn btn-ghost btn-sm" onClick={() => run(() => api.patch('/admin/messages/' + m.id, { is_read: !m.is_read }))}>{m.is_read ? 'تعليم كغير مقروء' : 'تم القراءة'}</button>
        <button className="btn btn-ghost btn-sm" style={bad} onClick={async () => (await confirmBox('حذف الرسالة؟', { ok: 'حذف', danger: true })) && run(() => api.del('/admin/messages/' + m.id))}>حذف</button>
      </div>
    </div>
  ));
}

function AdminForm({ done }) {
  return (
    <FormModal title="إضافة أدمن" submit="إرسال الدعوة" onSave={async (d) => { await api.post('/admin/admins', d); toast('تم إرسال الدعوة بالإيميل', 'ok'); done(); }}>
      <F label="الاسم" name="name" required />
      <F label="البريد الإلكتروني" name="email" type="email" dir="ltr" required />
      <F label="الموبايل (اختياري)" name="phone" dir="ltr" />
    </FormModal>
  );
}

export function Team() {
  const { data, error, reload } = useLoad(async () => (await api.get('/admin/admins')).admins);
  const invite = () => reactModal((close) => <AdminForm done={() => { close(); reload(); }} />);
  const remove = async (id) => {
    if (await confirmBox('إزالة صلاحية الإدارة من هذا الحساب؟', { ok: 'إزالة', danger: true })) attempt(async () => { await api.del('/admin/admins/' + id); await reload(); }, 'تم');
  };
  return (
    <>
      <div className="alert info">🛡️ الأدمن يقدر يدير كل شيء: الطلبات، المنيو، العملاء، الإعدادات. أضف شخصًا موثوقًا فقط — هيوصله إيميل لتعيين كلمة مروره.</div>
      <div className="toolbar"><button className="btn btn-primary" onClick={invite}>+ إضافة أدمن</button></div>
      {!data ? <Loading error={error} /> : data.map((a) => (
        <div key={a.id} className="irow" style={{ gridTemplateColumns: '1fr auto' }}>
          <div>
            <h4>{a.name} {a.has_password ? null : <span className="pill-sm w">لم يعيّن كلمة مرور بعد</span>}</h4>
            <small dir="ltr">{a.email}</small>{a.last_login_at && <><br /><small>آخر دخول: {ago(a.last_login_at)}</small></>}
          </div>
          <button className="btn btn-sm btn-ghost" style={bad} onClick={() => remove(a.id)}>إزالة الصلاحية</button>
        </div>
      ))}
    </>
  );
}

const Panel = ({ title, children }) => <div className="panel"><h3>{title}</h3>{children}</div>;

function SettingsForm({ values: s, uploads }) {
  const { busy, error, submit } = useSubmit(async (d) => {
    setSettings(await api.put('/admin/settings', { ...d, accepting_orders: !!d.accepting_orders, receipt_width: +d.receipt_width }));
    toast('تم حفظ الإعدادات', 'ok');
  });
  const T = (name, label, hint, ltr) => <F label={label} name={name} defaultValue={s[name] ?? ''} dir={ltr ? 'ltr' : undefined} hint={hint} />;
  return (
    <form noValidate onSubmit={submit}>
      <Panel title="🟢 التشغيل">
        <Check name="accepting_orders" on={s.accepting_orders} style={{ marginBottom: '1rem' }}>استقبال الطلبات من الموقع</Check>
        <div className="grid2">{T('closed_message', 'رسالة إيقاف الطلبات')}<F label="الحد الأدنى لطلب التوصيل (ج)" name="min_order" type="number" min="0" defaultValue={s.min_order} hint="0 = بدون حد أدنى" /></div>
        {T('announcement', 'شريط إعلان أعلى الموقع', 'يظهر لكل الزوار. اتركه فارغًا لإخفائه.')}
      </Panel>
      <Panel title="🏪 بيانات المطعم">
        <div className="grid2">
          {T('restaurant_name', 'اسم المطعم')}{T('tagline', 'الشعار النصي')}{T('address', 'العنوان')}{T('hours_text', 'مواعيد العمل')}
          {T('phone_primary', 'رقم الطلبات 1', '', true)}{T('phone_secondary', 'رقم الطلبات 2', '', true)}{T('phone_complaints', 'رقم الشكاوى والاقتراحات', '', true)}
          {T('whatsapp', 'واتساب (بصيغة دولية بدون +)', '201039694806', true)}{T('delivery_area', 'منطقة التوصيل')}{T('google_rating', 'متوسط تقييم جوجل (اختياري)', 'مثال: 4.8')}
        </div>
      </Panel>
      <Panel title="🔗 الروابط"><div className="grid2">{T('facebook_url', 'فيسبوك', '', true)}{T('instagram_url', 'إنستجرام', '', true)}{T('tiktok_url', 'تيك توك', '', true)}{T('maps_url', 'رابط خرائط جوجل', '', true)}</div></Panel>
      <Panel title="🎬 الفيديوهات">
        <p style={{ color: 'var(--muted)', marginBottom: '.6rem' }}>ارفع الفيديو على Cloudinary (Media Library) وانسخ رابطه هنا. يظهر في الرئيسية وصفحة &quot;عن المطعم&quot;.</p>
        <div className="grid2">{T('hero_video_url', 'فيديو الرئيسية', '', true)}{T('about_video_url', 'فيديو "عن المطعم"', '', true)}</div>
      </Panel>
      <Panel title="🖨️ الطباعة"><F label="عرض ورق الفاتورة" as="select" name="receipt_width" defaultValue={s.receipt_width === 58 ? 58 : 80} style={{ maxWidth: 200 }}><option value="80">80 مم</option><option value="58">58 مم</option></F></Panel>
      <Panel title="☁️ الخدمات"><div>Cloudinary (رفع الصور): <b style={{ color: uploads ? 'var(--ok)' : 'var(--bad)' }}>{uploads ? '✅ مُفعّل' : '⚠️ غير مُعد — أضف CLOUDINARY_* في ملف .env'}</b></div></Panel>
      <div className="err-msg">{error}</div>
      <Btn busy={busy} className="btn btn-primary btn-lg">💾 حفظ الإعدادات</Btn>
    </form>
  );
}

export function Settings() {
  const { data, error } = useLoad(async () => ({ values: await api.get('/admin/settings'), uploads: (await api.get('/admin/upload-status')).enabled }));
  return data ? <SettingsForm {...data} /> : <Loading error={error} />;
}

const Table = ({ title, head, rows, render }) => (
  <div className="panel">
    <h3>{title}</h3>
    <div className="wrap-x"><table className="t"><tbody>
      <tr>{head.map((h) => <th key={h}>{h}</th>)}</tr>
      {rows.map((r, i) => <tr key={i}><td><small>{fmtDate(r.created_at)}</small></td>{render(r)}</tr>)}
    </tbody></table></div>
  </div>
);

export function Audit() {
  const { data, error } = useLoad(async () => ({ log: (await api.get('/admin/audit')).rows, emails: (await api.get('/admin/emails')).rows }));
  if (!data) return <Loading error={error} />;
  return (
    <>
      <Table title="آخر العمليات" head={['الوقت', 'المستخدم', 'العملية', 'تفاصيل']} rows={data.log} render={(r) => <><td>{r.actor}</td><td dir="ltr">{r.action}</td><td>{r.details || ''}</td></>} />
      <Table title="سجل الإيميلات المرسلة" head={['الوقت', 'إلى', 'الموضوع', 'الحالة']} rows={data.emails} render={(r) => <><td dir="ltr">{r.to_email}</td><td>{r.subject}</td><td>{r.status === 'sent' ? '✅' : '❌ ' + (r.error || '')}</td></>} />
    </>
  );
}
