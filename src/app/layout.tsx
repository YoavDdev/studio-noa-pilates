import type { Metadata, Viewport } from 'next'
import { Frank_Ruhl_Libre, Heebo } from 'next/font/google'
import './globals.css'
import './error-suppression'
import { AuthProvider } from '@/contexts/AuthContext'
import { Toaster } from 'react-hot-toast'
import ChromeGate from '@/components/ChromeGate'
import { MotionFlag, SiteFooter, SiteHeader } from '@/components/site'
import { SITE } from '@/config/site'

// Display serif → var(--font-display) / `font-display`
const display = Frank_Ruhl_Libre({
  subsets: ['hebrew', 'latin'],
  variable: '--font-frank-ruhl',
  display: 'swap',
})

// Text / UI sans → var(--font-sans) / `font-sans`
const sans = Heebo({
  subsets: ['hebrew', 'latin'],
  variable: '--font-heebo',
  display: 'swap',
})

export const metadata: Metadata = {
  title: {
    default: SITE.title,
    template: `%s | ${SITE.name}`,
  },
  description: SITE.description,
  keywords: ['נועה גורלניק', 'פילאטיס', 'פלייסטיק', 'תנועה', 'נשימה', 'שיעורי וידאו', 'שיעורים אונליין'],
  authors: [{ name: SITE.name }],
  openGraph: {
    title: SITE.title,
    description: SITE.description,
    siteName: SITE.name,
    type: 'website',
    locale: 'he_IL',
  },
}

export const viewport: Viewport = {
  themeColor: '#faf7f1',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="he"
      dir="rtl"
      className={`${display.variable} ${sans.variable}`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body className="min-h-screen font-sans antialiased">
        <AuthProvider>
          {/* /lab/* design explorations bring their own chrome */}
          <ChromeGate>
            <SiteHeader />
          </ChromeGate>
          {children}
          <ChromeGate>
            <SiteFooter />
          </ChromeGate>
          <Toaster
            position="top-center"
            toastOptions={{
              duration: 4000,
              style: {
                background: 'var(--color-ink)',
                color: 'var(--color-on-dark)',
                border: '1px solid var(--color-line-dark)',
                borderRadius: 0,
                padding: '0.75rem 1.1rem',
                fontSize: '0.9375rem',
                fontFamily: 'var(--font-sans)',
                boxShadow: '0 24px 48px -24px rgb(26 20 16 / 0.45)',
                direction: 'rtl',
              },
              success: { iconTheme: { primary: 'var(--color-gold)', secondary: 'var(--color-ink)' } },
              error: { iconTheme: { primary: '#f0a79b', secondary: 'var(--color-ink)' } },
            }}
          />
        </AuthProvider>
        <MotionFlag />
      </body>
    </html>
  )
}
