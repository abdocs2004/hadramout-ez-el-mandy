import HomePage from '@/components/pages/HomePage';
import { reactPage } from '@/components/mountPage';
import { api } from '../api.js';
import { state } from '../store.js';

export async function render() {
  let reviews = [];
  try { reviews = (await api.get('/reviews')).reviews || []; } catch {}
  return reactPage(
    { title: '', desc: 'حضرموت عز المندي: مندي حضرمي ومشويات وصواني وطواجن وتوصيل سريع 24 ساعة لجميع أنحاء حدائق أكتوبر.' },
    <HomePage settings={state.settings} menu={state.menu || []} banner={(state.banners || [])[0]} reviews={reviews} />,
  );
}
