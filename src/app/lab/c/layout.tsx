import type { Metadata } from 'next'
import { Frank_Ruhl_Libre, Heebo } from 'next/font/google'
import './cinema.css'

const serif = Frank_Ruhl_Libre({
  subsets: ['hebrew', 'latin'],
  variable: '--c-serif',
  display: 'swap',
})

const sans = Heebo({
  subsets: ['hebrew', 'latin'],
  variable: '--c-sans',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'נועה גורלניק — תנועה ונשימה | כיוון C · Cinematic Studio',
  description: 'ספריית שיעורי וידאו בפילאטיס, פלייסטיק, נשימה ותנועה עם נועה גורלניק. מנוי חודשי או שנתי.',
}

export default function LabCLayout({ children }: { children: React.ReactNode }) {
  return <div className={`lab-c ${serif.variable} ${sans.variable}`}>{children}</div>
}
