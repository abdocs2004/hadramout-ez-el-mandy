'use client';

import { useEffect } from 'react';

// محتوى شاشة التحميل؛ كود الواجهة بيستبدله بعد ما يشتغل
const boot = {
  __html: '<div id="boot" class="tw:grid tw:min-h-[70vh] tw:place-items-center"><img src="/img/logo.png" alt="" style="width:160px;animation:breathe 1.6s infinite"></div>',
};
const empty = { __html: '' };

export default function SiteShell() {
  useEffect(() => {
    import('@/client/app.js'); // بيشتغل مرة واحدة بس
  }, []);

  return (
    <>
      <a href="#app" className="sr">تخطي إلى المحتوى</a>
      <div id="announce" className="announce" hidden suppressHydrationWarning dangerouslySetInnerHTML={empty} />
      <header className="hdr" id="hdr" suppressHydrationWarning />
      <main id="app" suppressHydrationWarning dangerouslySetInnerHTML={boot} />
      <div id="footer" suppressHydrationWarning />
      <nav className="tabbar" id="tabbar" aria-label="تنقل سريع" suppressHydrationWarning />
      <a className="wa" id="waBtn" href="https://wa.me/" target="_blank" rel="noopener" aria-label="واتساب">
        <svg viewBox="0 0 32 32">
          <path d="M16 3a13 13 0 0 0-11 19.9L3 29l6.3-2A13 13 0 1 0 16 3zm0 2.4a10.6 10.6 0 1 1-5.6 19.6l-.4-.2-3.7 1.2 1.2-3.6-.3-.4A10.6 10.6 0 0 1 16 5.4zm-4 5.4c-.3 0-.7.1-1 .5-.4.4-1.3 1.2-1.3 3s1.3 3.5 1.5 3.7c.2.3 2.6 4.1 6.4 5.6 3.1 1.2 3.8 1 4.4.9.7-.1 2.1-.9 2.4-1.7.3-.8.3-1.5.2-1.7-.1-.1-.3-.2-.7-.4l-2.3-1.1c-.3-.1-.6-.2-.8.2-.2.3-.9 1.1-1.1 1.3-.2.2-.4.3-.7.1-.4-.2-1.4-.5-2.7-1.6-1-.9-1.7-2-1.9-2.3-.2-.4 0-.5.1-.7l.5-.6c.2-.2.2-.4.4-.6.1-.2 0-.4 0-.6l-1-2.4c-.2-.6-.5-.5-.7-.5h-.6z" />
        </svg>
      </a>
    </>
  );
}
