// الهيدر والفوتر والشريط السفلي
import { useEffect, useRef, useState } from 'react';
import { api } from '@/client/api.js';
import { navigate, openCart } from '@/client/app.js';
import { cart, setUser } from '@/client/store.js';
import { ICON, toast } from '@/client/ui.js';
import { Svg } from './Spin';
import { useStore } from './useStore';

const NAV = [['/', 'الرئيسية'], ['/menu', 'المنيو'], ['/book', 'الحجوزات'], ['/about', 'عن المطعم'], ['/contact', 'تواصل معنا']];
const on = (path, href) => (path === href ? 'active on' : undefined);

function Badge({ id }) {
  useStore();
  const n = cart.count();
  const ref = useRef(null);
  const previous = useRef(n);
  useEffect(() => {
    if (previous.current === n) return;
    previous.current = n;
    const el = ref.current;
    el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
  }, [n]);
  return <span ref={ref} className="cart-badge" id={id} hidden={!n}>{n}</span>;
}

export function Header({ path }) {
  const { user: u } = useStore();
  const [pop, setPop] = useState(false);
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    setNavOpen(false);
  }, [path]);

  useEffect(() => {
    if (!pop) return;
    const close = () => setPop(false);
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [pop]);

  useEffect(() => {
    if (!navOpen) return;
    const onKey = (e) => { if (e.key === 'Escape') setNavOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [navOpen]);

  async function logout() {
    await api.post('/auth/logout');
    cart.clear();
    setUser(null);
    toast('تم تسجيل الخروج', 'ok');
    navigate('/');
  }

  return (
    <>
    <div className="container">
      <a className="brand" href="/" aria-label="حضرموت عز المندي"><img src="/img/logo.png" alt="حضرموت عز المندي" width="75" height="50" /></a>
      <nav className="nav" aria-label="القائمة الرئيسية">{NAV.map(([h, t]) => <a key={h} href={h} className={on(path, h)}>{t}</a>)}</nav>
      <div className="hdr-actions">
        <a className="btn btn-primary btn-sm" href="/menu" style={{ marginInlineEnd: '.3rem' }}>اطلب الآن</a>
        <button id="cartBtn" className="icon-btn" aria-label="السلة" onClick={openCart}><Svg html={ICON.cart} /><Badge id="cartBadge" /></button>
        {u ? (
          <div style={{ position: 'relative' }}>
            <button className="user-chip" aria-haspopup="true" onClick={(e) => { e.stopPropagation(); setPop((v) => !v); }}>
              <span className="av">{u.avatar_url ? <img src={u.avatar_url} alt="" referrerPolicy="no-referrer" /> : u.name.trim()[0]}</span>
              <span className="nm">{u.name.split(' ')[0]}</span>
            </button>
            <div className="menu-pop" hidden={!pop}>
              {u.role === 'admin' && <a href="/admin">⚙️ لوحة التحكم</a>}
              <a href="/account">👤 حسابي</a><a href="/orders">🧾 طلباتي</a><a href="/account?tab=r">📅 حجوزاتي</a>
              <button onClick={logout}>🚪 تسجيل الخروج</button>
            </div>
          </div>
        ) : <a className="btn btn-ghost btn-sm" href="/login">دخول</a>}
        <button
          className="icon-btn nav-toggle"
          type="button"
          aria-label={navOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
          aria-expanded={navOpen}
          onClick={() => setNavOpen((v) => !v)}
        >
          {navOpen ? (
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
          ) : (
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          )}
        </button>
      </div>
    </div>
    <nav className={`mobile-nav${navOpen ? ' open' : ''}`} aria-label="قائمة الجوال" aria-hidden={!navOpen}>
      <div className="mobile-nav-inner">
        {NAV.map(([h, t]) => (
          <a key={h} href={h} className={on(path, h)} onClick={() => setNavOpen(false)}>{t}</a>
        ))}
      </div>
    </nav>
    </>
  );
}

export function TabBar({ path }) {
  const { user: u } = useStore();
  const link = (href, icon, label) => <a href={href} className={on(path, href)}><Svg html={icon} /><span>{label}</span></a>;
  return (
    <>
      {link('/', ICON.home, 'الرئيسية')}
      {link('/menu', ICON.menu, 'المنيو')}
      <button id="cartBtn2" aria-label="السلة" onClick={openCart}><Svg html={ICON.cart} /><span>السلة</span><Badge id="cartBadge2" /></button>
      {link(u ? '/account' : '/login', ICON.user, u ? 'حسابي' : 'دخول')}
    </>
  );
}

const Ext = ({ href, children }) => <a href={href} target="_blank" rel="noopener">{children}</a>;

export function Footer({ settings: s }) {
  return (
    <>
      <div className="zig" />
      <footer className="footer"><div className="container">
        <div className="cols">
          <div><img src="/img/logo-gold.png" alt="" style={{ height: 90, width: 'auto', marginBottom: '.8rem' }} /><p>{s.tagline || ''}. أكل طازة من مطبخنا، وتوصيل لحد باب بيتك في حدائق أكتوبر.</p></div>
          <div><h5>روابط سريعة</h5><ul>{NAV.map(([h, t]) => <li key={h}><a href={h}>{t}</a></li>)}<li><a href="/orders">طلباتي</a></li></ul></div>
          <div><h5>معلومات</h5><ul><li><a href="/privacy">سياسة الخصوصية</a></li><li><a href="/terms">الشروط والأحكام</a></li><li><Ext href={s.maps_url}>الموقع على الخريطة</Ext></li></ul></div>
          <div><h5>تواصل معنا</h5><ul>
            <li>📍 {s.address}</li><li>🕒 {s.hours_text}</li>
            <li>📞 <a href={`tel:${s.phone_primary}`} dir="ltr">{s.phone_primary}</a></li>
            <li>📞 <a href={`tel:${s.phone_secondary}`} dir="ltr">{s.phone_secondary}</a></li>
            <li>
              {s.facebook_url && <Ext href={s.facebook_url}>فيسبوك</Ext>}{' '}
              {s.instagram_url && <>· <Ext href={s.instagram_url}>إنستجرام</Ext></>}{' '}
              {s.tiktok_url && <>· <Ext href={s.tiktok_url}>تيك توك</Ext></>}
            </li>
          </ul></div>
        </div>
        <div className="legal">© {new Date().getFullYear()} حضرموت عز المندي — جميع الحقوق محفوظة</div>
      </div></footer>
    </>
  );
}
