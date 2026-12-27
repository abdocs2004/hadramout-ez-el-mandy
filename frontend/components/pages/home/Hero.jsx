import { useEffect, useRef, useState } from 'react';
import { navigate, openDish } from '@/client/app.js';
import { heroFx } from '@/client/effects.js';
import { findItemByName } from '@/client/store.js';

const HOTSPOTS = [
  { key: 'lamb', left: 50, top: 60, label: 'تفاصيل تيس المندي', title: 'تيس مندي', text: 'لحم طري على الأرز البسمتي مع السلطات والطواجن.', item: 'تيس مندي' },
  { key: 'rice', left: 27, top: 80, label: 'تفاصيل لحم المندي', title: 'لحم مندي', text: 'نفر أو نص نفر على الأرز المندي.', item: 'لحم مندي' },
  { key: 'salad', left: 11, top: 57, label: 'السلطات', title: 'سلطات وصوص طازة', text: 'بتتقدم مع المندي والوجبات، عشان السفرة تكمل.' },
];

export default function Hero({ settings: s, banner }) {
  const section = useRef(null);
  const stage = useRef(null);
  const [open, setOpen] = useState(null);
  const spot = HOTSPOTS.find((h) => h.key === open);
  const item = spot?.item ? findItemByName(spot.item) : null;

  useEffect(() => {
    const stop = heroFx(stage.current);
    const g = window.gsap;
    let ctx;
    if (g) {
      ctx = g.context(() => {
        g.from('[data-h]', { y: 34, opacity: 0, duration: 0.9, stagger: 0.12, ease: 'power3.out' });
        g.from('.stage-card', { scale: 0.88, opacity: 0, rotate: -4, duration: 1.2, ease: 'elastic.out(1,.7)' });
        if (window.ScrollTrigger) {
          g.registerPlugin(window.ScrollTrigger);
          g.to('.glow-ring', { scrollTrigger: { trigger: section.current, scrub: 1, start: 'top top', end: 'bottom top' }, y: 120, scale: 1.2 });
        }
      }, section);
    }
    return () => { stop(); ctx?.revert(); };
  }, []);

  function go() {
    setOpen(null);
    if (item) openDish(item.id); else navigate('/menu');
  }

  return (
    <section className="hero" ref={section}>
      <div className="container hero-grid">
        <div className="hero-copy">
          <span className="badge-live"><i className="dot" /> مفتوح 24 ساعة · توصيل لكل حدائق أكتوبر</span>
          <h1 data-h="">المندي الحضرمي<br /><em>على أصوله</em></h1>
          <p className="lead" data-h="">{s.tagline || 'المندي والمشويات على أصولها'}. أكل طازة من مطبخنا بيوصلك لحد باب بيتك، أو تعالى استمتع بيه في الفرع.</p>
          <div className="hero-cta" data-h=""><a className="btn btn-primary btn-lg" href="/menu">🔥 اطلب الآن</a><a className="btn btn-ghost btn-lg" href="/book">📅 احجز طاولتك</a></div>
          <div className="hero-feats" data-h=""><span>⚡ توصيل سريع</span><span>🥘 طازة من مطبخنا</span><span>🎉 وجبات للمناسبات والشركات</span></div>
          {banner && (
            <a className="promo" href={banner.link_url || '/menu'} style={{ marginTop: '1.4rem', display: 'flex' }}>
              <div><b>{banner.title}</b><div>{banner.subtitle || ''}</div></div>
              <span className="btn btn-gold btn-sm">{banner.button_text || 'اطلب الآن'}</span>
            </a>
          )}
        </div>
        <div className="hero-stage" ref={stage} onClick={(e) => !e.target.closest('.hot, .hot-card') && setOpen(null)}>
          <div className="glow-ring" />
          <div className="stage-card">
            <img className="plate" src="/img/hero.webp" srcSet="/img/hero-sm.webp 760w, /img/hero.webp 1368w" sizes="(max-width:980px) 92vw, 600px" alt="صينية مندي لحم حضرمي على الأرز البسمتي" width="1368" height="1149" fetchPriority="high" />
            <canvas aria-hidden="true" />
            {HOTSPOTS.map((h) => (
              <button key={h.key} className={`hot ${open === h.key ? 'open' : ''}`} style={{ left: `${h.left}%`, top: `${h.top}%` }} aria-label={h.label} onClick={() => setOpen(open === h.key ? null : h.key)}>+</button>
            ))}
            {spot && (
              <div className="hot-card" style={{ left: `${Math.min(Math.max(spot.left, 28), 72)}%`, top: `${spot.top > 60 ? spot.top - 34 : spot.top + 8}%`, transform: 'translateX(-50%)' }}>
                <h4>{spot.title}</h4><p>{spot.text}</p>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="pr">{item ? `من ${item.price_from} ج` : ''}</span>
                  <button className="btn btn-primary btn-sm" onClick={go}>{item ? 'اطلبه' : 'المنيو'}</button>
                </div>
              </div>
            )}
            <div className="float-chip" style={{ top: '8%', insetInlineStart: '2%' }}>⭐ طعم لا يُنسى</div>
            <div className="float-chip" style={{ bottom: '6%', insetInlineEnd: '3%', animationDelay: '-2s' }}>🛵 أسرع دليفري</div>
          </div>
        </div>
      </div>
    </section>
  );
}
