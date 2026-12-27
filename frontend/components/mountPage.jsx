// بيركّب صفحة React جوه راوتر الموقع الحالي
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';

export function reactPage({ title, desc }, element) {
  let root;
  return {
    title,
    desc,
    mount(outlet) {
      root = createRoot(outlet.firstElementChild);
      flushSync(() => root.render(element));
    },
    unmount() {
      const r = root;
      // التأجيل بيمنع تحذير فك التركيب أثناء الرسم
      queueMicrotask(() => r?.unmount());
    },
  };
}
