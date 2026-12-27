import AccountPage from '@/components/pages/AccountPage';
import { reactPage } from '@/components/mountPage';
import { api } from '../api.js';
import { state } from '../store.js';

export async function render() {
  if (!state.user) return { redirect: '/login?next=/account' };
  const [{ addresses }, { reservations }] = await Promise.all([api.get('/auth/addresses'), api.get('/my/reservations')]);
  return reactPage({ title: 'حسابي' }, <AccountPage user={state.user} addresses={addresses} reservations={reservations} />);
}
