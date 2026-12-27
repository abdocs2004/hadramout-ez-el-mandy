'use client';

import { useState } from 'react';
import { api } from '@/client/api.js';
import { toast } from '@/client/ui.js';
import { Button, Card, ErrorMessage, Field, Grid2, Page, PageTitle } from '@/components/ui';

function InfoCard({ icon, title, children }) {
  return (
    <div className="tw:flex tw:items-start tw:gap-[.8rem] tw:rounded-[var(--r)] tw:border tw:border-solid tw:border-[color:var(--line)] tw:bg-white tw:p-[1.1rem]">
      <span className="tw:text-[length:1.8rem]">{icon}</span>
      <div><b>{title}</b><br />{children}</div>
    </div>
  );
}

const Tel = ({ n }) => <a href={`tel:${n}`} dir="ltr">{n}</a>;

export default function ContactPage({ settings: s, user }) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    setError('');
    setSending(true);
    try {
      await api.post('/contact', Object.fromEntries(new FormData(form)));
      form.reset();
      toast('وصلتنا رسالتك، شكرًا!', 'ok');
    } catch (ex) {
      setError(ex.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <Page>
      <PageTitle>تواصل معنا</PageTitle>
      <p className="tw:text-[color:var(--muted)]">عندك استفسار أو اقتراح أو شكوى؟ احنا بنسمعك.</p>
      <div className="tw:mt-6 tw:grid tw:grid-cols-2 tw:items-start tw:gap-12 tw:max-[981px]:grid-cols-1">
        <div>
          <div className="tw:grid tw:grid-cols-1 tw:gap-4">
            <InfoCard icon="📞" title="للطلب والحجز"><Tel n={s.phone_primary} /> · <Tel n={s.phone_secondary} /></InfoCard>
            <InfoCard icon="📣" title="للشكاوى والاقتراحات"><Tel n={s.phone_complaints} /></InfoCard>
            <InfoCard icon="📍" title="العنوان">
              {s.address}<br />
              <a href={s.maps_url} target="_blank" rel="noopener" className="tw:font-bold tw:text-[color:var(--ember)]">الاتجاهات على الخريطة</a>
            </InfoCard>
            <InfoCard icon="🕒" title="مواعيد العمل">{s.hours_text}</InfoCard>
          </div>
        </div>
        <div className="tw:grid tw:grid-cols-1 tw:gap-4">
          <Card as="form" onSubmit={submit} noValidate>
            <h3 className="tw:mb-[.8rem]">ابعتلنا رسالة</h3>
            <Grid2>
              <Field label="الاسم" id="name" defaultValue={user?.name || ''} maxLength={120} required />
              <Field label="الموبايل" id="phone" dir="ltr" inputMode="tel" defaultValue={user?.phone || ''} />
            </Grid2>
            <Field label="البريد الإلكتروني" id="email" type="email" dir="ltr" defaultValue={user?.email || ''} />
            <Field label="رسالتك" id="message" as="textarea" rows={4} maxLength={2000} required />
            <ErrorMessage>{error}</ErrorMessage>
            <Button block loading={sending}>إرسال</Button>
          </Card>
          <div className="tw:min-h-[340px] tw:overflow-hidden tw:rounded-[var(--r-lg)] tw:border-4 tw:border-solid tw:border-white tw:bg-[var(--sand)] tw:shadow-[var(--shadow)]">
            <iframe title="الموقع" loading="lazy" src={s.maps_embed} allowFullScreen referrerPolicy="no-referrer-when-downgrade" className="tw:h-full tw:min-h-[340px] tw:w-full tw:border-0" />
          </div>
        </div>
      </div>
    </Page>
  );
}
