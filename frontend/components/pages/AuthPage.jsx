import { useEffect, useState } from 'react';
import { api } from '@/client/api.js';
import { navigate } from '@/client/app.js';
import { setUser, state } from '@/client/store.js';
import { ICON, toast } from '@/client/ui.js';
import { Btn, F, Svg } from '../Spin';
import { useSubmit } from '../useSubmit';

const GERR = { google_not_configured: 'تسجيل الدخول بجوجل غير مفعّل حاليًا', google_failed: 'فشل تسجيل الدخول بجوجل، حاول مرة أخرى', blocked: 'هذا الحساب موقوف' };
const link = { color: 'var(--ember)', fontWeight: 800 };
const center = { textAlign: 'center' };
const PASSWORD_HINT = '8 أحرف على الأقل، حروف وأرقام';

const Title = ({ children, size = '1.7rem' }) => <h1 className="page-title" style={{ ...center, fontSize: size }}>{children}</h1>;
const Google = ({ next }) => <><a className="btn btn-google btn-block" href={`/api/auth/google?next=${encodeURIComponent(next)}`}><Svg html={ICON.google} /> المتابعة بحساب جوجل</a><div className="divider">أو</div></>;

function Form({ action, label, children }) {
  const { busy, error, submit } = useSubmit(action);
  return (
    <form noValidate onSubmit={submit}>
      {children}
      <div className="err-msg" role="alert">{error}</div>
      <Btn busy={busy} className="btn btn-primary btn-block btn-lg">{label}</Btn>
    </form>
  );
}

function Login({ next, error }) {
  const login = async (d) => {
    const r = await api.post('/auth/login', d);
    setUser(r.user);
    toast('أهلًا ' + r.user.name.split(' ')[0], 'ok');
    navigate(r.user.role === 'admin' && next === '/' ? '/admin' : next);
  };
  return (
    <>
      <Title>أهلًا بعودتك 👋</Title>
      {error && <div className="alert bad">{GERR[error] || 'حصل خطأ'}</div>}
      <Google next={next} />
      <Form action={login} label="دخول">
        <F label="البريد الإلكتروني" id="email" name="email" type="email" autoComplete="email" dir="ltr" required />
        <F label="كلمة المرور" id="password" name="password" type="password" autoComplete="current-password" required />
      </Form>
      <p style={{ ...center, marginTop: '1rem' }}><a href="/forgot-password" style={{ color: 'var(--ember)', fontWeight: 700 }}>نسيت كلمة المرور؟</a></p>
      <p style={{ ...center, marginTop: '.5rem' }}>ماعندكش حساب؟ <a href={`/register?next=${encodeURIComponent(next)}`} style={link}>سجّل الآن</a></p>
    </>
  );
}

function Register({ next }) {
  const register = async (d) => {
    const r = await api.post('/auth/register', d);
    setUser(r.user);
    toast('تم إنشاء حسابك! أرسلنا لك رابط تأكيد البريد', 'ok');
    navigate(next);
  };
  return (
    <>
      <Title>انضم لعيلة عز المندي 🍛</Title>
      <Google next={next} />
      <Form action={register} label="إنشاء الحساب">
        <F label="الاسم" id="name" name="name" autoComplete="name" required maxLength={120} />
        <F label="البريد الإلكتروني" id="email" name="email" type="email" autoComplete="email" dir="ltr" required />
        <F label="رقم الموبايل" id="phone" name="phone" inputMode="tel" autoComplete="tel" dir="ltr" placeholder="01012345678" required hint="هنتواصل معاك عليه لتأكيد الطلبات" />
        <F label="كلمة المرور" id="password" name="password" type="password" autoComplete="new-password" required minLength={8} hint={PASSWORD_HINT} />
      </Form>
      <p className="hint" style={{ ...center, marginTop: '.6rem' }}>بالتسجيل أنت توافق على <a href="/terms" style={{ textDecoration: 'underline' }}>الشروط</a> و<a href="/privacy" style={{ textDecoration: 'underline' }}>الخصوصية</a></p>
      <p style={{ ...center, marginTop: '1rem' }}>عندك حساب؟ <a href={`/login?next=${encodeURIComponent(next)}`} style={link}>سجّل الدخول</a></p>
    </>
  );
}

function Forgot() {
  const [sent, setSent] = useState(false);
  return (
    <>
      <Title size="1.6rem">استعادة كلمة المرور</Title>
      <p style={{ ...center, color: 'var(--muted)', marginBottom: '1rem' }}>اكتب بريدك وهنبعتلك رابط لتعيين كلمة مرور جديدة.</p>
      {sent ? <div className="alert ok">✅ لو البريد مسجل عندنا، هيوصلك رابط الاستعادة خلال دقايق. (اتأكد من الرسائل غير المرغوبة كمان)</div> : (
        <Form label="إرسال الرابط" action={async (d) => { await api.post('/auth/forgot-password', d); setSent(true); }}>
          <F label="البريد الإلكتروني" id="email" name="email" type="email" dir="ltr" required />
        </Form>
      )}
      <p style={{ ...center, marginTop: '1rem' }}><a href="/login" style={{ color: 'var(--ember)', fontWeight: 700 }}>العودة لتسجيل الدخول</a></p>
    </>
  );
}

function Reset({ token }) {
  const reset = async (d) => { await api.post('/auth/reset-password', { token, password: d.password }); toast('تم تغيير كلمة المرور، سجّل الدخول', 'ok'); navigate('/login'); };
  return (
    <>
      <Title size="1.6rem">اختر كلمة مرور جديدة</Title>
      {token ? (
        <Form action={reset} label="حفظ"><F label="كلمة المرور الجديدة" id="password" name="password" type="password" autoComplete="new-password" minLength={8} required hint={PASSWORD_HINT} /></Form>
      ) : <div className="alert bad">الرابط غير صالح</div>}
    </>
  );
}

function Verify({ token }) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    api.post('/auth/verify-email', { token }).then(
      () => { setResult({ ok: true }); if (state.user) setUser({ ...state.user, email_verified: true }); },
      (e) => setResult({ error: e.message }),
    );
  }, [token]);
  return (
    <div style={center}>
      {!result && <><div className="big" style={{ fontSize: '3rem' }}>⏳</div><p>جاري تأكيد بريدك…</p></>}
      {result?.ok && <><div style={{ fontSize: '3.5rem' }}>✅</div><h2>تم تأكيد بريدك بنجاح</h2><p style={{ margin: '1rem 0' }}><a className="btn btn-primary" href="/menu">ابدأ الطلب</a></p></>}
      {result?.error && <><div style={{ fontSize: '3.5rem' }}>⚠️</div><h2>{result.error}</h2><p style={{ margin: '1rem 0' }}><a className="btn btn-dark" href="/account">طلب رابط جديد من حسابي</a></p></>}
    </div>
  );
}

const VIEWS = { login: Login, register: Register, 'forgot-password': Forgot, 'reset-password': Reset, 'verify-email': Verify };

export default function AuthPage({ kind, ...props }) {
  const View = VIEWS[kind];
  return (
    <div className="container auth-wrap">
      <div className="card auth-card"><img className="logo" src="/img/logo.png" alt="" width="150" /><View {...props} /></div>
    </div>
  );
}
