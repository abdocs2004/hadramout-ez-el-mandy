import OrdersPage from '@/components/pages/OrdersPage';
import { reactPage } from '@/components/mountPage';
import { api } from '../api.js';
import { state } from '../store.js';

export async function render() {
  if (!state.user) return { redirect: '/login?next=/orders' };
  const { orders } = await api.get('/orders');
  return reactPage({ title: 'طلباتي' }, <OrdersPage orders={orders} />);
}
