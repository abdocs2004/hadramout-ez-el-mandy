import OrderPage from '@/components/pages/OrderPage';
import { reactPage } from '@/components/mountPage';
import { api } from '../api.js';
import { state } from '../store.js';

export async function render({ params, query }) {
  if (!state.user) return { redirect: '/login?next=' + encodeURIComponent(location.pathname) };
  const code = params[0].toUpperCase();
  let data;
  try {
    data = await api.get('/orders/' + code);
  } catch (e) {
    return reactPage({ title: 'طلب' }, (
      <div className="container page"><div className="empty"><div className="big">🔎</div><h2>{e.message}</h2><p style={{ marginTop: '1rem' }}><a className="btn btn-dark" href="/orders">طلباتي</a></p></div></div>
    ));
  }
  return reactPage({ title: 'طلب ' + code }, <OrderPage code={code} initial={data} isNew={query.get('new') === '1'} settings={state.settings} />);
}
