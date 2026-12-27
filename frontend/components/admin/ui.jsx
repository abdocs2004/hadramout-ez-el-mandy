import { useCallback, useEffect, useRef, useState } from 'react';
import { PAY, PAYM, STATUS, toast } from '@/client/ui.js';
import { uploadImage } from '@/lib/admin.js';
import { Btn } from '../Spin';
import { useSubmit } from '../useSubmit';

// تحميل بيانات من الـ API مع إعادة التحميل
export function useLoad(fn, deps = []) {
  const [state, setState] = useState({});
  const seq = useRef(0);
  const latest = useRef(fn);
  latest.current = fn;
  const reload = useCallback(async () => {
    const n = ++seq.current;
    try {
      const data = await latest.current();
      if (n === seq.current) setState({ data });
    } catch (e) {
      if (n === seq.current) setState((s) => ({ ...s, error: e.message }));
    }
  }, []);
  useEffect(() => { reload(); }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...state, reload };
}

export const Loading = ({ error }) => (error ? <div className="alert bad">⚠️ {error}</div> : <div className="skel" style={{ height: 120 }} />);
export const Empty = ({ children }) => <div className="empty-s">{children}</div>;
export const StatusBadge = ({ status }) => <span className={`status s-${status}`}>{STATUS[status]}</span>;
export const PayBadge = ({ order: o }) => <span className={`pill-sm ${o.payment_status === 'paid' ? 'ok' : o.payment_status === 'awaiting' ? 'w' : ''}`}>{PAYM[o.payment_method]} · {PAY[o.payment_status]}</span>;
export const Switch = (props) => <label className="switch" title={props.title}><input type="checkbox" {...props} /><span /></label>;
export const Check = ({ name, on, children, style }) => (
  <label style={{ display: 'flex', gap: '.6rem', alignItems: 'center', fontWeight: 700, ...style }}><Switch name={name} defaultChecked={!!on} /> {children}</label>
);

export const toLocal = (s) => (s ? s.replace(' ', 'T').slice(0, 16) : '');
export const fromLocal = (s) => (s ? new Date(s).toISOString() : '');

// تنفيذ إجراء مع رسالة خطأ
export async function attempt(action, ok) {
  try { await action(); if (ok) toast(ok, 'ok'); return true; } catch (e) { toast(e.message, 'err'); return false; }
}

export function Uploader({ name, value }) {
  const [url, setUrl] = useState(value || '');
  const [status, setStatus] = useState('');
  async function pick(e) {
    const input = e.target, file = input.files[0];
    if (!file) return;
    setStatus('جاري الرفع…');
    try { setUrl(await uploadImage(file)); setStatus('✅ تم الرفع'); }
    catch (er) { setStatus('⚠️ ' + (/غير مُعد|501/.test(er.message) ? 'Cloudinary غير مُعد — أضف بياناته في ملف .env أو الصق رابط صورة' : er.message)); }
    input.value = '';
  }
  return (
    <div className="uploader">
      <div className="pv">{url ? <img src={url} alt="" /> : '🖼️'}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <input type="hidden" name={name} value={url} />
        <div style={{ display: 'flex', gap: '.4rem', flexWrap: 'wrap' }}>
          <label className="btn btn-dark btn-sm" style={{ cursor: 'pointer' }}>رفع صورة<input type="file" accept="image/*" hidden onChange={pick} /></label>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => { const u = prompt('الصق رابط الصورة'); if (u) setUrl(u.trim()); }}>رابط</button>
          {url && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setUrl('')}>إزالة</button>}
        </div>
        <small className="hint" style={{ display: 'block', marginTop: '.3rem', color: 'var(--muted)' }}>{status}</small>
      </div>
    </div>
  );
}

// نافذة نموذج: onSave بتستقبل قيم الحقول و عنصر النموذج
export function FormModal({ title, onSave, submit: label = 'حفظ', buttonClass = 'btn btn-primary btn-block', children }) {
  const { busy, error, submit } = useSubmit(onSave);
  return (
    <div className="m-body pad">
      <h3>{title}</h3>
      <form style={{ marginTop: '1rem' }} noValidate onSubmit={submit}>
        {children}
        <div className="err-msg">{error}</div>
        <Btn busy={busy} className={buttonClass}>{label}</Btn>
      </form>
    </div>
  );
}
