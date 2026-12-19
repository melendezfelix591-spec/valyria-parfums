import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://valyria-parfums.vercel.app'),
  title: { default: 'Valyria Parfums · Perfumes 100% originales', template: '%s · Valyria Parfums' },
  description: 'Perfumería de diseñador y árabe: Lattafa, Armaf, Afnan, Rasasi, Ariana Grande, Valentino y más. Paga con Binance, Zelle, Bs o divisas y pide por WhatsApp.',
  icons: { icon: '/favicon.png', apple: '/favicon.png' },
  openGraph: { siteName: 'Valyria Parfums', locale: 'es_VE', type: 'website', images: ['/assets/img/hero/hero-9pm-elixir.webp'] }
};

export const viewport: Viewport = { themeColor: '#0e0d0c', colorScheme: 'dark', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500&family=Jost:wght@300;400;500;600&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
