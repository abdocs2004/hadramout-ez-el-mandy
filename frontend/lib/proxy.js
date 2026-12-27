// يحوّل الطلبات للباك إند مع الحفاظ على الـ Host والكوكيز (نفس سلوك السيرفر القديم)
import http from 'node:http';
import https from 'node:https';
import { Readable } from 'node:stream';

export function proxy(req) {
  const api = new URL(process.env.API_URL || 'http://localhost:3000');
  const url = new URL(req.url);
  const headers = Object.fromEntries(req.headers);
  delete headers.connection;
  if (!headers['x-forwarded-proto']) headers['x-forwarded-proto'] = url.protocol.replace(':', '');
  const lib = api.protocol === 'https:' ? https : http;
  // لو الباك إند على دومين خارجي (https) لازم الـ Host يبقى بتاعه
  if (api.protocol === 'https:') headers.host = api.host;

  return new Promise((resolve) => {
    const up = lib.request(
      { hostname: api.hostname, port: api.port || (api.protocol === 'https:' ? 443 : 80), path: url.pathname + url.search, method: req.method, headers },
      (r) => {
        const out = new Headers();
        for (let i = 0; i < r.rawHeaders.length; i += 2) {
          if (!/^(connection|keep-alive|transfer-encoding)$/i.test(r.rawHeaders[i])) out.append(r.rawHeaders[i], r.rawHeaders[i + 1]);
        }
        const empty = req.method === 'HEAD' || [204, 304].includes(r.statusCode);
        if (empty) r.resume();
        resolve(new Response(empty ? null : Readable.toWeb(r), { status: r.statusCode, headers: out }));
      },
    );
    up.on('error', () => resolve(Response.json({ error: 'السيرفر (backend) غير متاح. تأكد إنه شغال على ' + api.origin }, { status: 502 })));
    req.signal?.addEventListener('abort', () => up.destroy());
    if (req.body) Readable.fromWeb(req.body).pipe(up); else up.end();
  });
}
