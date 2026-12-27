// عميل الـ API
export class ApiError extends Error {
  constructor(message, status, data) { super(message); this.status = status; this.data = data; }
}
async function call(method, url, body) {
  let res;
  try {
    res = await fetch('/api' + url, {
      method, credentials: 'same-origin',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch { throw new ApiError('تعذر الاتصال بالسيرفر، تأكد من الإنترنت', 0); }
  let data = null;
  try { data = await res.json(); } catch {}
  if (!res.ok) throw new ApiError((data && data.error) || 'حصل خطأ، حاول مرة أخرى', res.status, data);
  return data;
}
export const api = {
  get: (u) => call('GET', u), post: (u, b = {}) => call('POST', u, b), put: (u, b = {}) => call('PUT', u, b),
  patch: (u, b = {}) => call('PATCH', u, b), del: (u) => call('DELETE', u),
};
