import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'CricScorer — Best for offline scoring',
    short_name: 'CricScorer',
    description: 'Ball-by-ball cricket scoring that works without internet.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0d4a33',
    theme_color: '#0d4a33',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
