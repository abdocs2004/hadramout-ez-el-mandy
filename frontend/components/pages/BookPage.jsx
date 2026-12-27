'use client';

import { useState } from 'react';
import { api } from '@/client/api.js';
import { toast } from '@/client/ui.js';
import { Button, Card, ErrorMessage, Eyebrow, Field, Grid2, Page, PageTitle } from '@/components/ui';

const TYPES = [
  ['table', '🍽️', 'حجز طاولة'],
  ['birthday', '🎂', 'عيد ميلاد'],
  ['event', '🎉', 'مناسبة / عزومة'],
];

export default function BookPage({ user, phone }) {
  const [type, setType] = useState('table');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const today = new Date(Date.now() + 2 * 3600e3).toISOString().slice(0, 10);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setSending(true);
    try {
      await api.post('/reservations', Object.fromEntries(new FormData(e.currentTarget)));
      setDone(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      window.confetti?.({ particleCount: 90, spread: 70, origin: { y: 0.4 } });
      toast('تم استلام طلب الحجز', 'ok');
    } catch (ex) {
      setError(ex.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <Page width={760}>
      <Eyebrow>📅 احجز مكانك</Eyebrow>
      <PageTitle>حجز طاولة أو مناسبة</PageTitle>
      <p className="tw:mb-[1.4rem] tw:text-[color:var(--muted)]">
        املا الطلب وموظفنا هيتواصل معاك لتأكيد الحجز. بنجهز كمان وجبات للأفراح والحفلات ولمصانع وشركات.
      </p>

      {done ? (
        <Card className="tw:text-center">
          <div className="tw:text-[length:4rem]">🎉</div>
          <h2>تم استلام طلب الحجز</h2>
          <p className="tw:mb-4 tw:mt-2 tw:text-[color:var(--muted)]">
            هنتواصل معاك قريبًا لتأكيده{user?.email ? '، وهيوصلك إيميل بالتفاصيل' : ''}.
          </p>
          <Button href="/menu">تصفح المنيو</Button>
        </Card>
      ) : (
        <Card as="form" onSubmit={submit} noValidate>
          <div role="radiogroup" aria-label="نوع الحجز" className="tw:grid tw:grid-cols-3 tw:gap-[.8rem] tw:max-[641px]:gap-[.4rem]">
            {TYPES.map(([value, emoji, label]) => (
              <label key={value} className="tw:cursor-pointer">
                <input type="radio" name="type" value={value} checked={type === value} onChange={() => setType(value)} className="tw:peer tw:absolute tw:opacity-0" />
                <span
                  className={`tw:block tw:rounded-2xl tw:border-2 tw:border-solid tw:px-2 tw:py-[1.1rem] tw:text-center tw:font-extrabold tw:transition-all tw:duration-[250ms] tw:peer-focus-visible:outline tw:max-[641px]:text-[length:.85rem] ${
                    type === value ? 'tw:-translate-y-[3px] tw:border-[color:var(--ember)] tw:bg-[rgba(217,83,30,.06)]' : 'tw:border-[color:var(--line)] tw:bg-white'
                  }`}
                >
                  <span className={`tw:block tw:text-[length:2.2rem] tw:transition-transform ${type === value ? 'tw:-rotate-6 tw:scale-[1.2]' : ''}`}>{emoji}</span>
                  {label}
                </span>
              </label>
            ))}
          </div>

          <Grid2 className="tw:mt-[1.2rem]">
            <Field label="التاريخ" id="date" type="date" min={today} defaultValue={today} required />
            <Field label="الوقت" id="time" type="time" defaultValue="20:00" required />
            <Field label="عدد الأفراد" id="guests" type="number" min="1" max="500" defaultValue="4" required />
            {type !== 'table' && <Field label="اسم صاحب المناسبة" id="occasionName" maxLength={120} />}
          </Grid2>
          <Grid2>
            <Field label="الاسم" id="name" defaultValue={user?.name || ''} maxLength={120} required />
            <Field label="الموبايل" id="phone" defaultValue={user?.phone || ''} dir="ltr" inputMode="tel" placeholder="01012345678" required />
          </Grid2>
          {!user && <Field label="البريد الإلكتروني (اختياري — لإرسال تأكيد الحجز)" id="email" type="email" dir="ltr" />}
          <Field label="ملاحظات (اختياري)" id="notes" as="textarea" rows={3} maxLength={600} placeholder="تورتة، تزيين، طلبات خاصة…" />
          <ErrorMessage>{error}</ErrorMessage>
          <Button size="lg" block loading={sending}>إرسال طلب الحجز</Button>
        </Card>
      )}

      <p className="tw:mt-4 tw:text-center tw:text-[color:var(--muted)]">
        أو اتصل مباشرة: <a href={`tel:${phone}`} dir="ltr" className="tw:font-extrabold tw:text-[color:var(--ember)]">{phone}</a>
      </p>
    </Page>
  );
}
