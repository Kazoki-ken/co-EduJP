import type { MetadataRoute } from 'next';

/**
 * Lets phones add the site to the home screen as an app-like shortcut
 * ("Bosh ekranga qo‘shish"), with the KitsuGO icon and name.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'KitsuGO — yapon tili so‘zlari',
    short_name: 'KitsuGO',
    description: 'Yaponcha so‘zlarni takrorlash, o‘yinlar va JLPT bilan o‘rganing.',
    lang: 'uz',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#FFFFFF',
    theme_color: '#9AAE47',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    ],
  };
}
