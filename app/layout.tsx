import type { Metadata, Viewport } from 'next';
import { Barlow_Condensed, Inter } from 'next/font/google';
import './globals.css';
import AppNav from '@/components/nav/AppNav';
import Header from '@/components/nav/Header';
import Startup from '@/components/nav/Startup';

const head = Barlow_Condensed({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-head' });
const body = Inter({ subsets: ['latin'], variable: '--font-body' });

export const metadata: Metadata = {
  title: 'CricScorer — Best for offline scoring',
  description: 'Ball-by-ball cricket scoring that works without internet. Live scoreboard, full scorecard, fall of wickets and over-by-over charts.',
  applicationName: 'CricScorer',
  icons: {
    icon: [{ url: '/icon-32.png', sizes: '32x32', type: 'image/png' }, { url: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
    apple: [{ url: '/icon-180.png', sizes: '180x180' }],
  },
  appleWebApp: { capable: true, title: 'CricScorer', statusBarStyle: 'black-translucent' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0d4a33',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${head.variable} ${body.variable}`}>
      <body>
        <div className="shell">
          <Header />
          <AppNav />
          <div className="content">
            <Startup />
            {children}
          </div>
        </div>
      </body>
    </html>
  );
}
