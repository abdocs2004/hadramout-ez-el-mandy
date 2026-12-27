import CheckoutPage from '@/components/pages/CheckoutPage';
import { reactPage } from '@/components/mountPage';
import { api } from '../api.js';
import { state } from '../store.js';

export async function render() {
  if (!state.user) return { redirect: '/login?next=' + encodeURIComponent('/checkout') };
  if (!state.cart.length) {
    return reactPage({ title: 'إتمام الطلب' }, (
      <div className="container page"><div className="empty"><div className="big">🛒</div><h2>سلتك فاضية</h2><p style={{ margin: '1rem 0' }}><a className="btn btn-primary" href="/menu">تصفح المنيو</a></p></div></div>
    ));
  }
  let addresses = [];
  try { addresses = (await api.get('/auth/addresses')).addresses; } catch {}
  return reactPage({ title: 'إتمام الطلب' }, <CheckoutPage settings={state.settings} user={state.user} addresses={addresses} />);
}
