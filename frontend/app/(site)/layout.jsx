import Script from 'next/script';
import SiteShell from '@/components/SiteShell';
import '@/styles/site.css';

const title = 'حضرموت عز المندي — المندي والمشويات على أصولها | حدائق أكتوبر';

export const metadata = {
  title,
  description: 'حضرموت عز المندي: مندي حضرمي ومشويات وصواني وطواجن وتوصيل سريع 24 ساعة لجميع أنحاء حدائق أكتوبر. اطلب أونلاين أو احجز طاولتك.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/img/favicon.png', apple: '/img/apple-touch-icon.png' },
  openGraph: {
    title: 'حضرموت عز المندي — المندي والمشويات على أصولها',
    description: 'مندي حضرمي ومشويات وتوصيل 24 ساعة في حدائق أكتوبر. اطلب الآن!',
    images: ['/img/og.jpg'],
    locale: 'ar_EG',
  },
};
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#3d2013' };

const jsonLd = {"@context":"https://schema.org","@type":"Restaurant","name":"حضرموت عز المندي","alternateName":"Hadramout Ez El Mandy","servesCuisine":["Mandi","Grill","Egyptian","Yemeni"],"image":"/img/og.jpg","telephone":"+201039694806","priceRange":"EGP","address":{"@type":"PostalAddress","streetAddress":"مول صن جيت، حدائق أكتوبر","addressLocality":"6th of October City","addressCountry":"EG"},"geo":{"@type":"GeoCoordinates","latitude":29.8915522,"longitude":31.0685751},"openingHours":"Mo-Su 00:00-23:59","hasMap":"https://maps.app.goo.gl/iT1XC28kTw2X8fWM9","sameAs":["https://www.facebook.com/HadramoutEzzElMandy/"]};

export default function SiteLayout({ children }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&family=Reem+Kufi:wght@500;600;700&display=swap" rel="stylesheet" />
        <link rel="preload" as="image" href="/img/hero-sm.webp" type="image/webp" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      </head>
      <body suppressHydrationWarning>
        <SiteShell />
        {children}
        <Script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js" strategy="beforeInteractive" />
        <Script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollTrigger.min.js" strategy="beforeInteractive" />
        <Script src="https://cdn.jsdelivr.net/npm/canvas-confetti@1.9.3/dist/confetti.browser.min.js" strategy="beforeInteractive" />
      </body>
    </html>
  );
}
