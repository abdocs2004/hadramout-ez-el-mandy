import AuthPage from '@/components/pages/AuthPage';
import { reactPage } from '@/components/mountPage';
import { state } from '../store.js';

const TITLES = { login: 'تسجيل الدخول', register: 'إنشاء حساب', 'forgot-password': 'نسيت كلمة المرور', 'reset-password': 'كلمة مرور جديدة', 'verify-email': 'تأكيد البريد' };
const safeNext = (n) => (n && n.startsWith('/') && !n.startsWith('//') ? n : '/');

export async function render({ params, query }) {
  const kind = params[0], next = safeNext(query.get('next'));
  if (state.user && ['login', 'register'].includes(kind)) return { redirect: next };
  return reactPage({ title: TITLES[kind] }, <AuthPage key={kind} kind={kind} next={next} error={query.get('error')} token={query.get('token')} />);
}
