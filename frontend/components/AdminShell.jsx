'use client';

import dynamic from 'next/dynamic';

// لوحة التحكم تعتمد على المتصفح بالكامل، فبدون SSR
const AdminApp = dynamic(() => import('./admin/AdminApp'), { ssr: false });

export default function AdminShell() {
  return <div id="root"><AdminApp /></div>;
}
