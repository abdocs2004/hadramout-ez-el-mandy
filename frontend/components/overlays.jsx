// تركيب نافذة الصنف وسلة التسوق
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { openModal } from '@/client/ui.js';
import CartDrawer from './CartDrawer';
import DishModal from './DishModal';

export function showDish(item, category) {
  let root;
  const modal = openModal('', { onClose: () => queueMicrotask(() => root.unmount()) });
  const host = document.createElement('div');
  modal.root.querySelector('.sheet').append(host);
  root = createRoot(host);
  root.render(<DishModal item={item} category={category} onClose={modal.close} />);
}

let cartRoot;
export function showCart(open) {
  if (!cartRoot) {
    if (!open) return;
    const host = document.createElement('div');
    document.body.append(host);
    cartRoot = createRoot(host);
    flushSync(() => cartRoot.render(<CartDrawer open={false} />));
    host.offsetWidth; // عشان حركة الفتح تشتغل أول مرة
  }
  cartRoot.render(<CartDrawer open={open} />);
  document.body.style.overflow = open ? 'hidden' : '';
}
