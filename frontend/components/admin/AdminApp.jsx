'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/client/api.js';
import { ICON, toast } from '@/client/ui.js';
import { beep, bus, isSoundOn, setSettings, setSound } from '@/lib/admin.js';
import { Btn, F, Svg } from '../Spin';
import { useSubmit } from '../useSubmit';
import Dashboard from './Dashboard';
import MenuAdmin from './MenuAdmin';
import Orders, { OrderRoute } from './Orders';
import { Offers, Reservations, Reviews } from './Marketing';
import { Audit, Customers, Messages, Settings, Team } from './System';
import { Empty, Loading } from './ui';

const NAV = [
  ['', '📊', 'الرئيسية'], ['orders', '🧾', 'الطلبات', 'orders'], ['menu', '🍽️', 'المنيو'], ['offers', '🏷️', 'العروض والكوبونات'],
  ['reservations', '📅', 'الحجوزات', 'res'], ['reviews', '⭐', 'التقييمات', 'rev'], ['customers', '👥', 'العملاء'], ['messages', '✉️', 'الرسائل', 'msg'],
  ['team', '🛡️', 'فريق الإدارة'], ['settings', '⚙️', 'الإعدادات'], ['audit', '📜', 'سجل النشاط'],
];
const PAGES = {
  '': ['نظرة عامة', Dashboard], orders: ['الطلبات', Orders], menu: ['إدارة المنيو', MenuAdmin], offers: ['العروض والكوبونات', Offers],
  reservations: ['الحجوزات', Reservations], reviews: ['التقييمات', Reviews], customers: ['العملاء', Customers], messages: ['رسائل التواصل', Messages],
  team: ['فريق الإدارة', Team], settings: ['الإعدادات', Settings], audit: ['سجل النشاط', Audit],
};
const readHash = () => location.hash.replace(/^#\/?/, '');

function Login({ message, onDone }) {
  const { busy, error, submit, setError } = useSubmit(async (d) => {
    const r = await api.post('/auth/login', d);
    if (r.user.role !== 'admin') { await api.post('/auth/logout'); return setError('هذا الحساب ليس لديه صلاحية الإدارة'); }
    onDone();
  });
  return (
    <div className="login-box"><div className="card">
      <img src="/img/logo.png" alt="" style={{ width: 150, margin: '0 auto 1rem' }} />
      <h1 className="page-title" style={{ textAlign: 'center', fontSize: '1.6rem' }}>لوحة التحكم</h1>
      {message && <div className="alert bad">{message}</div>}
      <a className="btn btn-google btn-block" href="/api/auth/google?next=%2Fadmin"><Svg html={ICON.google} /> المتابعة بحساب جوجل</a>
      <div className="divider">أو</div>
      <form noValidate onSubmit={submit}>
        <F label="البريد الإلكتروني" name="email" type="email" dir="ltr" required autoComplete="username" />
        <F label="كلمة المرور" name="password" type="password" required autoComplete="current-password" />
        <div className="err-msg">{error}</div>
        <Btn busy={busy} className="btn btn-primary btn-block btn-lg">دخول</Btn>
      </form>
      <p style={{ textAlign: 'center', marginTop: '1rem' }}><a href="/" style={{ color: 'var(--muted)' }}>← العودة للموقع</a> · <a href="/forgot-password" style={{ color: 'var(--ember)' }}>نسيت كلمة المرور؟</a></p>
    </div></div>
  );
}

function Shell({ user }) {
  const [hash, setHash] = useState(readHash);
  const [open, setOpen] = useState(false);
  const [sound, setSoundState] = useState(isSoundOn);
  const [live, setLive] = useState(null);
  const [badges, setBadges] = useState({});
  const [key, ...parts] = hash.split('/');
  const page = PAGES[key];

  const refreshBadges = useCallback(async () => {
    try {
      const s = await api.get('/admin/stats');
      setBadges({ orders: s.pending_calls, res: s.new_reservations, msg: s.unread_messages, rev: s.pending_reviews });
      document.title = (s.pending_calls ? `(${s.pending_calls}) ` : '') + 'لوحة التحكم | حضرموت عز المندي';
    } catch {}
  }, []);

  useEffect(() => {
    const route = () => {
      document.querySelectorAll('.modal,.overlay[data-m]').forEach((e) => e.remove());
      document.body.style.overflow = '';
      setHash(readHash());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', route);
    refreshBadges();
    const timer = setInterval(refreshBadges, 60000);

    // أحداث لحظية (SSE)
    const es = new EventSource('/api/admin/stream');
    es.onopen = () => setLive(true);
    es.onerror = () => setLive(false);
    es.addEventListener('order', (e) => {
      const d = JSON.parse(e.data);
      if (d.kind === 'new') { beep(); toast(`🔔 طلب جديد ${d.code} من ${d.name}`, 'ok'); }
      refreshBadges();
      bus.dispatchEvent(new CustomEvent('order', { detail: d }));
    });
    es.addEventListener('reservation', () => { beep(); toast('📅 طلب حجز جديد', 'ok'); refreshBadges(); bus.dispatchEvent(new CustomEvent('reservation')); });
    return () => { window.removeEventListener('hashchange', route); clearInterval(timer); es.close(); };
  }, [refreshBadges]);

  async function logout() {
    await api.post('/auth/logout');
    location.href = '/admin';
  }
  const Page = page?.[1];
  const title = key === 'orders' && parts[0] ? 'تفاصيل الطلب' : page?.[0];

  return (
    <div className="shell">
      <aside className={`side ${open ? 'open' : ''}`} onClick={(e) => e.target.closest('a') && setOpen(false)}>
        <img className="logo" src="/img/logo-gold.png" alt="" />
        <nav>
          {NAV.map(([k, icon, text, badge]) => (
            <a key={k} href={`#/${k}`} className={key === k ? 'on' : undefined}>{icon} {text}{badges[badge] > 0 && <span className="n">{badges[badge]}</span>}</a>
          ))}
        </nav>
        <div className="me"><div style={{ opacity: 0.7, padding: '0 .5rem' }}>{user.name}</div><a href="/" target="_blank">🌐 عرض الموقع</a><button onClick={logout}>🚪 تسجيل الخروج</button></div>
      </aside>
      <div className="main">
        <header className="top">
          <button className="icon-btn menu-btn" aria-label="القائمة" onClick={() => setOpen((v) => !v)}>☰</button>
          <h1>{title}</h1><div className="sp" />
          <button className={`btn btn-sm ${sound ? 'btn-gold' : 'btn-ghost'}`} onClick={() => { setSound(!sound); setSoundState(!sound); }}>{sound ? '🔔 الصوت مفعّل' : '🔕 تفعيل صوت الطلبات'}</button>
          <span className={`live ${live ? 'on' : ''}`} id="live"><i /><span>{live ? 'مباشر' : live === false ? 'جاري إعادة الاتصال…' : 'غير متصل'}</span></span>
        </header>
        <div className="content" id="view">
          {!page ? <Empty>الصفحة غير موجودة</Empty> : key === 'orders' && parts[0] ? <OrderRoute key={hash} id={+parts[0]} /> : <Page key={hash} />}
        </div>
      </div>
    </div>
  );
}

export default function AdminApp() {
  const [session, setSession] = useState(null);
  const start = useCallback(async () => {
    try {
      const me = (await api.get('/auth/me')).user;
      if (!me) return setSession({ login: true });
      if (me.role !== 'admin') return setSession({ login: true, message: 'هذا الحساب ليس لديه صلاحية الإدارة. سجّل بحساب أدمن.' });
      setSettings(await api.get('/admin/settings'));
      setSession({ user: me });
    } catch (e) {
      setSession({ error: e.message });
    }
  }, []);
  useEffect(() => { start(); }, [start]);

  if (!session) return null;
  if (session.error) return <Loading error={session.error} />;
  return session.login ? <Login message={session.message} onDone={start} /> : <Shell user={session.user} />;
}
