import type { Metadata, Viewport } from 'next'
import { Assistant } from 'next/font/google'
import './globals.css'
import './error-suppression'
import { AuthProvider } from '@/contexts/AuthContext'
import { Toaster } from 'react-hot-toast'
import { MotionFlag, SiteFooter, SiteHeader } from '@/components/site'
import { SITE, SITE_URL } from '@/config/site'

// One family for display and text: Assistant (thin weights for headings).
// → var(--font-display) / var(--font-sans)
const assistant = Assistant({
  subsets: ['hebrew', 'latin'],
  variable: '--font-assistant',
  display: 'swap',
})

// Sharing image and icons are file-based: opengraph-image.jpg, icon.svg, apple-icon.png, favicon.ico (this folder).
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE.name,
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
  twitter: {
    card: 'summary_large_image',
    title: SITE.title,
    description: SITE.description,
  },
  formatDetection: { telephone: false },
}

export const viewport: Viewport = {
  themeColor: '#fbf6f0',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="he"
      dir="rtl"
      className={assistant.variable}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body className="min-h-screen font-sans antialiased">
        <AuthProvider>
          <SiteHeader />
          {children}
          <SiteFooter />
          <Toaster
            position="top-center"
            toastOptions={{
              duration: 4000,
              style: {
                background: 'var(--color-ink)',
                color: 'var(--color-on-dark)',
                border: '1px solid var(--color-line-dark)',
                borderRadius: 999,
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
