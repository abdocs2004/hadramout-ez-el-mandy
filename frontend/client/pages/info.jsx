import AboutPage from '@/components/pages/AboutPage';
import ContactPage from '@/components/pages/ContactPage';
import { PrivacyPage, TermsPage } from '@/components/pages/LegalPage';
import { reactPage } from '@/components/mountPage';
import { state } from '../store.js';

export async function render({ params }) {
  const s = state.settings;
  switch (params[0]) {
    case 'about':
      return reactPage({ title: 'عن المطعم', desc: 'حكاية حضرموت عز المندي: المندي الحضرمي والمشويات على أصولها في حدائق أكتوبر.' }, <AboutPage settings={s} />);
    case 'contact':
      return reactPage({ title: 'تواصل معنا', desc: 'تواصل مع حضرموت عز المندي — حدائق أكتوبر.' }, <ContactPage settings={s} user={state.user} />);
    case 'privacy':
      return reactPage({ title: 'سياسة الخصوصية' }, <PrivacyPage settings={s} />);
    default:
      return reactPage({ title: 'الشروط والأحكام' }, <TermsPage settings={s} />);
  }
}
