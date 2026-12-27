import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { openModal } from '@/client/ui.js';

// نافذة منبثقة محتواها مكوّن React. render بتستقبل دالة الإغلاق
export function reactModal(render, options = {}) {
  let root;
  const modal = openModal('', { ...options, onClose: () => { options.onClose?.(); queueMicrotask(() => root.unmount()); } });
  const host = document.createElement('div');
  modal.root.querySelector('.sheet').append(host);
  root = createRoot(host);
  flushSync(() => root.render(render(modal.close)));
  return modal;
}
