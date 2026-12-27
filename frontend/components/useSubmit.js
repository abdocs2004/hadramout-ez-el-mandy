import { useState } from 'react';

// حالة إرسال النماذج: تحميل + رسالة خطأ
export function useSubmit(action) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(e) {
    e?.preventDefault?.();
    const data = e?.currentTarget?.tagName === 'FORM' ? Object.fromEntries(new FormData(e.currentTarget)) : undefined;
    const form = data && e.currentTarget;
    setError('');
    setBusy(true);
    try { await action(data, form); } catch (ex) { setError(ex.message); } finally { setBusy(false); }
  }
  return { busy, error, submit, setError };
}
