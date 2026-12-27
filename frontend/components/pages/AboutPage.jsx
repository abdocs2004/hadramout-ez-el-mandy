import { Button, Eyebrow, Page, PageTitle } from '@/components/ui';

const poster =
  'tw:relative tw:-rotate-[1.5deg] tw:overflow-hidden tw:rounded-[var(--r-lg)] tw:shadow-[var(--shadow-lg)] tw:transition-transform tw:duration-[400ms] tw:hover:rotate-0 tw:hover:scale-[1.02]';

export default function AboutPage({ settings: s }) {
  return (
    <Page>
      <div className="tw:grid tw:grid-cols-2 tw:items-center tw:gap-12 tw:max-[981px]:grid-cols-1">
        <div className="rv">
          <Eyebrow>عن المطعم</Eyebrow>
          <PageTitle className="tw:text-[length:clamp(2rem,5vw,3.2rem)]">حضرموت عز المندي</PageTitle>
          <p className="tw:text-[length:1.1rem]">{s.tagline}. من حضرموت اليمن جِه المندي، وعندنا بيتقدّم على أصوله: لحم طري على أرز بسمتي بنكهة مميزة، جنب مشويات على الفحم وطواجن وصواني للعزومات.</p>
          <p className="tw:mt-4">بنحضّر أكلنا طازة في مطبخنا، وبنوصله لحد باب بيتك في حدائق أكتوبر على مدار الساعة، أو تقدر تيجي تستمتع بيه في فرعنا في {s.address}. وكمان بنجهز وجبات للأفراح والحفلات والمناسبات، ولمصانع وشركات بأسعار مفاجأة.</p>
          <div className="tw:my-[1.4rem] tw:flex tw:flex-wrap tw:gap-x-[1.4rem] tw:gap-y-[.7rem] tw:text-[length:.95rem] tw:font-bold tw:text-[color:var(--b700)]">
            {['⏰ 24 ساعة', '🥘 طازة من مطبخنا', '🛵 توصيل سريع'].map((f) => <span key={f} className="tw:flex tw:items-center tw:gap-[.4rem]">{f}</span>)}
          </div>
          <Button href="/menu" size="lg">شوف المنيو</Button>
        </div>
        <div className="rv">
          <div className={poster}>
            <img src="/img/cover.webp" alt="حضرموت عز المندي" width="960" height="411" className="tw:w-full" />
            <img src="/img/grill.webp" alt="مشويات على الفحم" loading="lazy" className="tw:w-full" />
          </div>
        </div>
      </div>

      <div className="rv tw:relative tw:mt-12 tw:grid tw:aspect-video tw:place-items-center tw:overflow-hidden tw:rounded-[var(--r-lg)] tw:bg-[linear-gradient(135deg,var(--b700),var(--b950))] tw:text-white tw:shadow-[var(--shadow-lg)]">
        {s.about_video_url ? (
          <video src={s.about_video_url} controls playsInline preload="metadata" className="tw:absolute tw:inset-0 tw:h-full tw:w-full tw:object-cover" />
        ) : (
          <>
            <img src="/img/hero.webp" alt="" className="tw:absolute tw:inset-0 tw:h-full tw:w-full tw:object-contain tw:opacity-35" />
            <span aria-hidden="true" className="tw:relative tw:z-[2] tw:grid tw:h-[84px] tw:w-[84px] tw:place-items-center tw:rounded-full tw:bg-[var(--ember)] tw:text-[length:2rem] tw:shadow-[0_0_0_12px_rgba(217,83,30,.25)]">▶</span>
            <span className="tw:absolute tw:inset-x-0 tw:bottom-4 tw:text-center tw:text-[length:.9rem] tw:opacity-70">فيديو "من المطبخ" قريبًا</span>
          </>
        )}
      </div>
    </Page>
  );
}
