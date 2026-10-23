import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { PremiumSheetProvider } from '@/components/premium/PremiumSheet';
import { ThemeProvider, THEME_INIT_SCRIPT } from '@/context/ThemeContext';
import { AppLayoutShell } from '@/components/layout/AppLayoutShell';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { SESSION_HINT_SCRIPT } from '@/lib/sessionHint';
import { SITE_URL } from '@/lib/seo';
import { ErrorReporter } from '@/components/layout/ErrorReporter';

/* The landing page is the first thing a visitor sees, and it is written in
   Uzbek — the search snippet and share preview should match it. */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: 'KitsuGO',
  title: {
    default: "KitsuGO — Yapon tili so'zlarini o'rganish platformasi",
    template: '%s | KitsuGO',
  },
  description:
    "Yaponcha so'z boyligini oraliqli takrorlash (SRS), 6 xil o'yin, AI suhbatdosh va JLPT N5–N1 darajalari bilan o'rganing. Ro'yxatdan o'tish bepul.",
  keywords: [
    'yapon tili', "yaponcha so'zlar", "yapon tili lug'ati", "yaponcha-o'zbekcha lug'at",
    'JLPT', 'SRS', 'kanji', 'hiragana', 'katakana', "Minna no Nihongo so'zlari",
    "yapon tilini o'rganish", 'KitsuGO', 'Japanese vocabulary',
  ],
  authors: [{ name: 'KitsuGO' }],
  openGraph: {
    title: "KitsuGO — Yapon tili so'zlarini o'rganish platformasi",
    description:
      "Oraliqli takrorlash, o'yinlar va AI amaliyoti bilan yaponcha so'zlarni unutmaydigan qilib o'rganing.",
    type: 'website',
    locale: 'uz_UZ',
    siteName: 'KitsuGO',
    images: [{ url: `${SITE_URL}/og-image.png`, width: 1200, height: 630, alt: "KitsuGO — yapon tili so'zlarini o'rganing" }],
  },
  twitter: {
    card: 'summary_large_image',
    images: [`${SITE_URL}/og-image.png`],
  },
  // Search Console / Yandex Webmaster ownership codes, set on the server when
  // the owner registers the site there.
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined,
    yandex: process.env.NEXT_PUBLIC_YANDEX_VERIFICATION || undefined,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // No `dark` class on <html>: the server renders the default (light) palette
  // and THEME_INIT_SCRIPT adds `dark` back before first paint for anyone who
  // picked it.
  return (
    <html lang="uz" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: SESSION_HINT_SCRIPT }} />
      </head>
      <body className="font-sans antialiased flex flex-col min-h-screen">
        <GoogleOAuthProvider clientId="156336295197-pjb6ocbui8t994dhdg4nv827a22f8e84.apps.googleusercontent.com">
          <ThemeProvider>
            <AuthProvider>
              <ErrorReporter />
              <PremiumSheetProvider>
                <AppLayoutShell>
                  {children}
                </AppLayoutShell>
              </PremiumSheetProvider>
            </AuthProvider>
          </ThemeProvider>
        </GoogleOAuthProvider>
      </body>
    </html>
  );
}
