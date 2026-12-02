import type { Metadata } from 'next'
import { Frank_Ruhl_Libre, Heebo } from 'next/font/google'
import './a.css'

// Display serif — keeps the brand's existing voice, pushed to extreme sizes.
const serif = Frank_Ruhl_Libre({
  subsets: ['hebrew', 'latin'],
  variable: '--font-ke-serif',
  display: 'swap',
})

// Text / UI sans.
const sans = Heebo({
  subsets: ['hebrew', 'latin'],
  variable: '--font-ke-sans',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'נועה גורלניק — תנועה ונשימה | כיוון A · Kinetic Editorial',
  description:
    'ספריית שיעורי וידאו אונליין עם נועה גורלניק: פילאטיס, פלייסטיק, כוח, גמישות ונשימה. מנוי חודשי או שנתי.',
  robots: { index: false, follow: false },
}

export default function LabALayout({ children }: { children: React.ReactNode }) {
  return <div className={`${serif.variable} ${sans.variable}`}>{children}</div>
}
