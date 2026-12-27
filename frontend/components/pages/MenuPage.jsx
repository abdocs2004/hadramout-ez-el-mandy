import { useEffect, useRef, useState } from 'react';
import { emojiFor, ICON } from '@/client/ui.js';
import DishCard from '../DishCard';

const norm = (s) => String(s || '').replace(/[ًٌٍَُِّْ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase();

export default function MenuPage({ menu, banners }) {
  const [query, setQuery] = useState('');
  const [saleOnly, setSaleOnly] = useState(false);
  const [active, setActive] = useState(null);
  const nav = useRef(null);
  const list = useRef(null);
  const q = norm(query.trim());
  const blocks = menu
    .map((c) => ({ ...c, shown: c.items.filter((i) => (!q || norm(i.name + ' ' + (i.description || '')).includes(q)) && (!saleOnly || i.on_sale)) }))
    .filter((c) => c.shown.length);

  // تمييز القسم الظاهر في الشريط العلوي
  useEffect(() => {
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) if (en.isIntersecting) setActive(Number(en.target.dataset.cat));
    }, { rootMargin: '-35% 0px -60% 0px' });
    list.current.querySelectorAll('.cat-block').forEach((b) => io.observe(b));
    return () => io.disconnect();
  }, [q, saleOnly]);

  useEffect(() => {
    const box = nav.current, a = box.querySelector('a.active');
    if (a) box.scrollTo({ left: a.offsetLeft - box.clientWidth / 2 + a.clientWidth / 2, behavior: 'smooth' });
  }, [active]);

  function jump(e, id) {
    e.preventDefault();
    e.stopPropagation();
    document.getElementById('c-' + id)?.scrollIntoView({ behavior: 'smooth' });
    history.replaceState({}, '', '#c-' + id);
  }

  return (
    <>
      <div className="menu-hero">
        <div className="container">
          <span className="eyebrow" style={{ color: 'var(--gold2)' }}>اختار اللي نفسك فيه</span>
          <h1>منيو حضرموت عز المندي</h1>
          <p style={{ opacity: 0.8 }}>اضغط على أي طبق لاختيار الحجم والإضافات. الأسعار بالجنيه المصري.</p>
        </div>
      </div>
      <nav className="cat-nav" aria-label="أقسام المنيو">
        <div className="container" ref={nav}>
          {menu.map((c) => <a key={c.id} href={`#c-${c.id}`} className={active === c.id ? 'active' : undefined} onClick={(e) => jump(e, c.id)}>{emojiFor(c.name)} {c.name}</a>)}
        </div>
      </nav>
      <div className="container" style={{ paddingTop: '1rem', paddingBottom: '3rem' }}>
        {banners.map((b) => (
          <a key={b.id} className="promo" href={b.link_url || '/menu'}>
            <div><b>{b.title}</b><div>{b.subtitle || ''}</div></div>
            {b.button_text && <span className="btn btn-gold btn-sm">{b.button_text}</span>}
          </a>
        ))}
        <div className="menu-tools">
          <label className="search">
            <span className="sr">بحث</span>
            <input type="search" placeholder="ابحث عن طبق… (مثال: فرخة، كفتة، مندي)" autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} />
            <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: ICON.search }} />
          </label>
          <button className={`chip ${saleOnly ? 'on' : ''}`} onClick={() => setSaleOnly((v) => !v)}>🏷️ العروض فقط</button>
        </div>
        <div ref={list}>
          {blocks.map((c) => (
            <section key={c.id} className="cat-block" id={`c-${c.id}`} data-cat={c.id}>
              <h2>{emojiFor(c.name)} {c.name} {c.sale_label && <span className="tag" style={{ position: 'static' }}>{c.sale_label}</span>}</h2>
              {c.description && <p>{c.description}</p>}
              <div className="dish-grid">{c.shown.map((i) => <DishCard key={i.id} item={i} category={c} />)}</div>
            </section>
          ))}
        </div>
        {!blocks.length && <div className="empty"><div className="big">🔍</div><h3>مفيش نتائج</h3><p>جرب كلمة تانية.</p></div>}
      </div>
    </>
  );
}
