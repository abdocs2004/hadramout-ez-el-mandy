import MenuPage from '@/components/pages/MenuPage';
import { reactPage } from '@/components/mountPage';
import { state } from '../store.js';

export async function render() {
  return reactPage(
    { title: 'المنيو', desc: 'منيو حضرموت عز المندي: مندي، صواني، مشويات، وجبات، طواجن، محاشي، بروست، سندوتشات ومشروبات.' },
    <MenuPage menu={state.menu || []} banners={state.banners || []} />,
  );
}
