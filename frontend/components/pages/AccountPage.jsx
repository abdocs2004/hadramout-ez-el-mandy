import { useState } from 'react';
import { api } from '@/client/api.js';
import { navigate } from '@/client/app.js';
import { setUser, state } from '@/client/store.js';
import { confirmBox, fmtDay, RES_TYPE, toast } from '@/client/ui.js';
import { reactModal } from '../reactModal';
import { Btn, F } from '../Spin';
import { useStore } from '../useStore';
import { useSubmit } from '../useSubmit';

const RS = { new: 'قيد المراجعة', confirmed: 'مؤكد', rejected: 'مرفوض', cancelled: 'ملغي' };
const TABS = [['p', 'بياناتي'], ['a', 'عناويني'], ['r', 'حجوزاتي'], ['s', 'الأمان']];
const muted = { color: 'var(--muted)' };
const danger = { borderColor: 'var(--bad)', color: 'var(--bad)' };

function AddressForm({ address: a, onSaved }) {
  const { busy, error, submit } = useSubmit(async (d) => {
    d.is_default = !!d.is_default;
    await (a.id ? api.put('/auth/addresses/' + a.id, d) : api.post('/auth/addresses', d));
    toast('تم الحفظ', 'ok');
    onSaved();
  });
  return (
    <div className="m-body">
      <h3>{a.id ? 'تعديل العنوان' : 'عنوان جديد'}</h3>
      <form style={{ marginTop: '1rem' }} onSubmit={submit}>
        <F label="اسم العنوان" name="label" defaultValue={a.label || 'المنزل'} maxLength={60} />
        <div className="grid2">
          <F label="الشارع" name="street" defaultValue={a.street || ''} required />
          <F label="العمارة" name="building" defaultValue={a.building || ''} required />
          <F label="الدور" name="floor" defaultValue={a.floor || ''} />
          <F label="الشقة" name="apartment" defaultValue={a.apartment || ''} />
        </div>
        <F label="علامة مميزة" name="landmark" defaultValue={a.landmark || ''} />
        <label style={{ display: 'flex', gap: '.5rem' }}><input type="checkbox" name="is_default" defaultChecked={!!a.is_default} /> عنواني الافتراضي</label>
        <div className="err-msg">{error}</div>
        <Btn busy={busy} className="btn btn-primary btn-block" style={{ marginTop: '.8rem' }}>حفظ</Btn>
      </form>
    </div>
  );
}

function Addresses({ initial }) {
  const [list, setList] = useState(initial);
  const reload = async () => setList((await api.get('/auth/addresses')).addresses);
  const edit = (a = {}) => reactModal((close) => <AddressForm address={a} onSaved={() => { close(); reload(); }} />);
  async function remove(id) {
    if (!(await confirmBox('حذف العنوان؟', { ok: 'حذف', danger: true }))) return;
    await api.del('/auth/addresses/' + id);
    reload();
  }
  return (
    <>
      {list.length ? list.map((a) => (
        <div key={a.id} className="card" style={{ marginBottom: '.8rem', display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'center' }}>
          <div>
            <b>{a.label}</b> {a.is_default ? <span className="tag gold" style={{ position: 'static' }}>افتراضي</span> : null}
            <div style={muted}>{a.street}، عمارة {a.building}{a.floor ? '، الدور ' + a.floor : ''}{a.apartment ? '، شقة ' + a.apartment : ''}</div>
          </div>
          <div><button className="btn btn-sm btn-ghost" onClick={() => edit(a)}>تعديل</button> <button className="btn btn-sm btn-ghost" style={danger} onClick={() => remove(a.id)}>حذف</button></div>
        </div>
      )) : <div className="empty"><div className="big">📍</div><p>مفيش عناوين محفوظة</p></div>}
      <button className="btn btn-dark" style={{ marginTop: '1rem' }} onClick={() => edit()}>+ إضافة عنوان</button>
    </>
  );
}

function Profile({ user: u }) {
  const { busy, error, submit } = useSubmit(async (d) => {
    const r = await api.patch('/auth/profile', d);
    setUser({ ...state.user, ...r.user });
    toast('تم الحفظ', 'ok');
  });
  return (
    <form className="card" onSubmit={submit}>
      <div className="grid2">
        <F label="الاسم" name="name" defaultValue={u.name} required maxLength={120} />
        <F label="الموبايل" name="phone" defaultValue={u.phone || ''} dir="ltr" inputMode="tel" />
      </div>
      <F label="البريد الإلكتروني" defaultValue={u.email} dir="ltr" disabled />
      <div className="err-msg">{error}</div>
      <Btn busy={busy} className="btn btn-primary">حفظ التغييرات</Btn>
    </form>
  );
}

function Security({ user: u }) {
  const { busy, error, submit } = useSubmit(async (d, form) => {
    await api.post('/auth/change-password', d);
    toast('تم تغيير كلمة المرور', 'ok');
    form.reset();
  });
  async function destroy() {
    if (!(await confirmBox('متأكد إنك عايز تحذف حسابك نهائيًا؟', { ok: 'نعم، احذف حسابي', danger: true }))) return;
    try { await api.del('/auth/account'); toast('تم حذف الحساب', 'ok'); navigate('/'); setUser(null); } catch (e) { toast(e.message, 'err'); }
  }
  return (
    <>
      <form className="card" onSubmit={submit}>
        <h3 style={{ marginBottom: '.8rem' }}>{u.has_password ? 'تغيير كلمة المرور' : 'تعيين كلمة مرور'}</h3>
        {u.has_password && <F label="كلمة المرور الحالية" type="password" name="current" autoComplete="current-password" />}
        <F label="كلمة المرور الجديدة" type="password" name="password" minLength={8} autoComplete="new-password" />
        <div className="err-msg">{error}</div>
        <Btn busy={busy} className="btn btn-dark">حفظ</Btn>
      </form>
      <div className="card" style={{ marginTop: '1rem', borderColor: '#e7b6b0' }}>
        <h3 style={{ color: 'var(--bad)' }}>حذف الحساب</h3>
        <p style={{ ...muted, margin: '.4rem 0 .8rem' }}>سيتم حذف بياناتك الشخصية وعناوينك نهائيًا.</p>
        <button className="btn btn-ghost" style={danger} onClick={destroy}>حذف حسابي</button>
      </div>
    </>
  );
}

export default function AccountPage({ user: initialUser, addresses, reservations }) {
  const u = useStore().user || initialUser;
  const [tab, setTab] = useState(() => {
    const q = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('tab') : null;
    return TABS.some(([k]) => k === q) ? q : 'p';
  });
  const [sending, setSending] = useState(false);
  async function resend() {
    setSending(true);
    try { await api.post('/auth/resend-verification'); toast('تم إرسال الرابط على بريدك', 'ok'); } catch (e) { toast(e.message, 'err'); }
    setSending(false);
  }
  return (
    <div className="container page" style={{ maxWidth: 900 }}>
      <h1 className="page-title">أهلًا {u.name.split(' ')[0]} 👋</h1>
      {!u.email_verified && <div className="alert warn">📧 بريدك لسه ماتأكدش. <Btn busy={sending} className="btn btn-sm btn-dark" style={{ marginInlineStart: '.5rem' }} onClick={resend}>إعادة إرسال رابط التأكيد</Btn></div>}
      <div className="tabs" role="tablist">{TABS.map(([k, t]) => <button key={k} className={tab === k ? 'on' : undefined} onClick={() => setTab(k)}>{t}</button>)}</div>
      <section hidden={tab !== 'p'}><Profile user={u} /><p style={{ marginTop: '1rem' }}><a className="btn btn-ghost" href="/orders">🧾 طلباتي</a></p></section>
      <section hidden={tab !== 'a'}><Addresses initial={addresses} /></section>
      <section hidden={tab !== 'r'}>
        {reservations.length ? reservations.map((r) => (
          <div key={r.id} className="card" style={{ marginBottom: '.8rem' }}>
            <b>{RES_TYPE[r.type]}</b> <span className={`status ${r.status === 'confirmed' ? 'paid' : 's-' + (r.status === 'new' ? 'new' : 'cancelled')}`}>{RS[r.status]}</span>
            <div style={muted}>{fmtDay(r.res_date + ' 00:00:00')} · {r.res_time} · {r.guests} فرد</div>
            {r.admin_note && <div>📝 {r.admin_note}</div>}
          </div>
        )) : <div className="empty"><div className="big">📅</div><p>مفيش حجوزات</p></div>}
        <a className="btn btn-primary" href="/book">احجز الآن</a>
      </section>
      <section hidden={tab !== 's'}><Security user={u} /></section>
    </div>
  );
}
