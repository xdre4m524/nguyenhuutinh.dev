import type { Metadata, Viewport } from 'next';
import { Manrope, Noto_Serif } from 'next/font/google';
import localFont from 'next/font/local';
import './globals.css';

const sans = Manrope({
  variable: '--font-sans',
  subsets: ['latin', 'vietnamese'],
});

const serif = Noto_Serif({
  variable: '--font-serif',
  subsets: ['latin', 'vietnamese'],
});

const ink = localFont({
  src: './fonts/Hoshiko-Satsuki.ttf',
  variable: '--font-ink',
  display: 'swap',
  weight: '400',
  style: 'normal',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://nguyenhuutinh.dev'),
  title: 'Nguyen Huu Tinh',
  description:
    'Quiet ink-wash portfolio of Nguyen Huu Tinh (xDre4m524) — learning and building across web ERP systems, Python tools, old game servers, and Linux VPS.',
  keywords: ['Nguyen Huu Tinh', 'xDre4m524', 'developer', 'full-stack developer', 'portfolio', 'ink wash', 'thuy mac', 'web ERP', 'Python', 'Viet Nam developer'],
  authors: [{ name: 'Nguyen Huu Tinh', url: 'https://nguyenhuutinh.dev' }],
  openGraph: {
    type: 'website',
    url: '/',
    siteName: 'xDre4m524 — 墨齋 Ink Study',
    title: 'Nguyen Huu Tinh — 墨齋 Ink Study',
    description:
      'Quiet ink-wash portfolio of Nguyen Huu Tinh (xDre4m524) — wandering through web ERP, Python tools, old game servers, and Linux VPS, stroke by stroke. 心有猛龍 · 細嗅薔薇',
    locale: 'vi_VN',
    images: [{
      url: '/og.webp?v=2',
      width: 1200,
      height: 630,
      alt: 'Nguyen Huu Tinh — xDre4m524, ink-wash dragon artwork portfolio cover',
    }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Nguyen Huu Tinh — 墨齋 Ink Study',
    description:
      'Quiet ink-wash portfolio of Nguyen Huu Tinh (xDre4m524) — wandering through web ERP, Python tools, old game servers, and Linux VPS, stroke by stroke. 心有猛龍 · 細嗅薔薇',
    images: ['/og.webp?v=2'],
  },
  icons: {
    icon: [{ url: '/favicon.png', type: 'image/png' }],
    apple: '/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#050505',
  colorScheme: 'dark',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className={`${sans.variable} ${serif.variable} ${ink.variable}`}>{children}</body>
    </html>
  );
}
