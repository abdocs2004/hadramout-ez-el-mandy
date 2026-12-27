import { emojiFor, ICON, openModal, esc } from '@/client/ui.js';
import DishCard from '../DishCard';
import Hero from './home/Hero';

const MARQUEE = ['مندي حضرمي', 'مشويات على الفحم', 'صواني للعزومات', 'طواجن بيتي', 'بروست مقرمش', 'توصيل 24 ساعة', 'حدائق أكتوبر'];
const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
const sand = { background: 'var(--sand)', backgroundImage: 'none' };

function SectionHead({ eyebrow, title, children }) {
  return (
    <div className="sec-head rv">
      <span className="eyebrow">{eyebrow}</span><h2 className="sec-title">{title}</h2><div className="orn"><i /></div>
      {children}
    </div>
  );
}

function InfoCard({ icon, title, children }) {
  return <div className="info-card"><span className="e">{icon}</span><div><b>{title}</b><br />{children}</div></div>;
}

function VideoSection({ url }) {
  function play() {
    const m = openModal(`<video src="${esc(url)}" controls autoplay playsinline style="width:100%;border-radius:20px;display:block"></video>`, { cls: 'wide' });
    m.el.style.width = 'min(960px,100%)';
  }
  return (
    <section className="section"><div className="container">
      <SectionHead eyebrow="شوف بنفسك" title="من مطبخنا لسفرتك" />
      <div className="vid rv" style={{ maxWidth: 720, margin: '0 auto' }} onClick={url ? play : undefined}>
        {url ? <button className="play" aria-label="تشغيل الفيديو">▶</button>
          : <video src="/img/presentation.mp4" controls playsInline preload="metadata" poster="/img/grill.webp" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />}
      </div>
    </div></section>
  );
}

export default function HomePage({ settings: s, menu, banner, reviews }) {
  const featured = menu.flatMap((c) => c.items.filter((i) => i.is_featured && i.is_available).map((i) => [i, c])).slice(0, 8);
  return (
    <>
      <Hero settings={s} banner={banner} />
      <div className="marquee" aria-hidden="true">
        <div className="track">{Array.from({ length: 4 }, () => MARQUEE).flat().map((m, i) => <span key={i}>{m}</span>)}</div>
      </div>

      <section className="section"><div className="container">
        <SectionHead eyebrow="المنيو" title="اختار من أقسامنا" />
        <div className="cat-tiles">
          {menu.map((c, i) => (
            <a key={c.id} className="cat-tile rv" style={{ transitionDelay: `${(i % 6) * 60}ms` }} href={`/menu#c-${c.id}`}>
              {c.image_url && <img loading="lazy" src={c.image_url} alt="" />}
              <span className="emo">{emojiFor(c.name)}</span><b>{c.name}</b><small>{c.items.length} صنف</small>
            </a>
          ))}
        </div>
      </div></section>

      {featured.length > 0 && (
        <section className="section" style={sand}><div className="container">
          <SectionHead eyebrow="⭐ الأكثر تميزًا" title="أطباق لازم تجربها" />
          <div className="dish-grid rv">{featured.map(([it, c]) => <DishCard key={it.id} item={it} category={c} />)}</div>
          <p style={{ textAlign: 'center', marginTop: '2rem' }}><a className="btn btn-dark btn-lg" href="/menu">شوف المنيو كامل ←</a></p>
        </div></section>
      )}

      <section className="section dark"><div className="container">
        <div className="split">
          <div className="rv">
            <span className="eyebrow">🛵 خدمة التوصيل</span><h2 className="sec-title">أسرع توصيل في حدائق أكتوبر</h2>
            <p className="sec-sub" style={{ margin: '0 0 1.5rem', maxWidth: 'none' }}>أكلنا يوصل لحد باب بيتك ساخن وطازة. اطلب من الموقع، وموظفنا هيكلمك يأكد الطلب والعنوان ويحدد رسوم التوصيل حسب مكانك.</p>
            <div className="steps3" style={{ gridTemplateColumns: '1fr', gap: '1.4rem' }}>
              <div className="s"><h4>اختار أكلك</h4>تصفح المنيو وضيف للسلة.</div>
              <div className="s"><h4>هنكلمك نأكد</h4>مكالمة سريعة لتأكيد الطلب والعنوان والدفع.</div>
              <div className="s"><h4>استلم واستمتع</h4>الدليفري عندك أو استلم من الفرع.</div>
            </div>
            <p style={{ marginTop: '1.6rem' }}><a className="btn btn-gold btn-lg" href="/menu">ابدأ طلبك</a></p>
          </div>
          <div className="rv"><div className="poster"><img loading="lazy" src="/img/delivery.webp" alt="خدمة التوصيل في حدائق أكتوبر" width="820" height="1230" /></div></div>
        </div>
      </div></section>

      <VideoSection url={s.hero_video_url} />

      {reviews.length > 0 && (
        <section className="section" style={sand}><div className="container">
          <SectionHead eyebrow="آراء عملائنا" title="كلامهم أحلى من كلامنا">
            <p className="sec-sub" style={{ marginTop: '.8rem' }}>تقييمات حقيقية من عملائنا على خرائط جوجل {s.google_rating && <>— متوسط <b>{s.google_rating}</b> ⭐</>}</p>
          </SectionHead>
          <div className="rev-track rv">
            {reviews.map((r, i) => (
              <article key={i} className="rev">
                <div className="who"><span className="av">{r.author.trim()[0].toUpperCase()}</span><div><b>{r.author}</b><div className="stars">{stars(r.rating)}</div></div></div>
                <p>{r.body || ''}</p>
                {r.source === 'google' && (
                  <span className="g-badge"><span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: ICON.google }} /> تقييم على جوجل {r.source_note ? '· ' + r.source_note : ''}</span>
                )}
              </article>
            ))}
          </div>
          <p style={{ textAlign: 'center' }}><a className="btn btn-ghost" href={s.maps_url} target="_blank" rel="noopener">شوف كل التقييمات على جوجل</a></p>
        </div></section>
      )}

      <section className="section"><div className="container">
        <div className="band rv">
          <div><h3>عندك عيد ميلاد أو عزومة؟ 🎉</h3><p style={{ opacity: 0.85, maxWidth: '34em' }}>بنجهز وجبات للأفراح والحفلات والمناسبات، ولمصانع وشركات بأسعار مفاجأة. احجز طاولتك أو اطلب صينية العزومة.</p></div>
          <div style={{ display: 'flex', gap: '.7rem', flexWrap: 'wrap', position: 'relative', zIndex: 1 }}><a className="btn btn-gold btn-lg" href="/book">احجز الآن</a><a className="btn btn-light btn-lg" href={`tel:${s.phone_primary}`}>📞 كلمنا</a></div>
        </div>
      </div></section>

      <section className="section" style={{ paddingTop: 0 }}><div className="container split">
        <div className="rv">
          <span className="eyebrow">📍 الفرع</span><h2 className="sec-title">تعالى زورنا</h2>
          <div className="info-cards" style={{ gridTemplateColumns: '1fr 1fr', marginTop: '1rem' }}>
            <InfoCard icon="📍" title="العنوان">{s.address}</InfoCard>
            <InfoCard icon="🕒" title="المواعيد">{s.hours_text}</InfoCard>
            <InfoCard icon="📞" title="للطلب"><a href={`tel:${s.phone_primary}`} dir="ltr">{s.phone_primary}</a><br /><a href={`tel:${s.phone_secondary}`} dir="ltr">{s.phone_secondary}</a></InfoCard>
            <InfoCard icon="🛵" title="التوصيل">{s.delivery_area}</InfoCard>
          </div>
          <p style={{ marginTop: '1rem' }}><a className="btn btn-dark" href={s.maps_url} target="_blank" rel="noopener">فتح الاتجاهات</a></p>
        </div>
        <div className="map rv"><iframe title="موقع المطعم" loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={s.maps_embed} allowFullScreen /></div>
      </div></section>
    </>
  );
}
