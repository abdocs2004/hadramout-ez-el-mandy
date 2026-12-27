import BookPage from '@/components/pages/BookPage';
import { reactPage } from '@/components/mountPage';
import { state } from '../store.js';

export async function render() {
  return reactPage(
    { title: 'الحجوزات', desc: 'احجز طاولة أو عيد ميلاد أو مناسبة في حضرموت عز المندي — حدائق أكتوبر.' },
    <BookPage user={state.user} phone={state.settings.phone_primary} />,
  );
}
