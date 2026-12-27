import '@/styles/admin.css';

export const metadata = {
  title: 'لوحة التحكم | حضرموت عز المندي',
  robots: { index: false, follow: false },
  icons: { icon: '/img/favicon.png' },
};
export const viewport = { width: 'device-width', initialScale: 1 };

export default function AdminLayout({ children }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&family=Reem+Kufi:wght@500;700&display=swap" rel="stylesheet" />
      </head>
      <body className="adm" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
