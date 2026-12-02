import type { Metadata } from 'next'
import { Frank_Ruhl_Libre, Rubik } from 'next/font/google'
import './breath.css'

const display = Frank_Ruhl_Libre({
  subsets: ['hebrew', 'latin'],
  weight: ['300', '400', '500'],
  variable: '--font-b-display',
  display: 'swap',
})

const body = Rubik({
  subsets: ['hebrew', 'latin'],
  weight: ['300', '400', '500'],
  variable: '--font-b-body',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'נועה גורלניק — תנועה ונשימה | כיוון B · Breath',
  description:
    'ספריית שיעורי וידאו בפילאטיס, פלייסטיק, נשימה ותנועה עם נועה גורלניק. מנוי חודשי או שנתי, לתרגל בכל מקום.',
}

export default function LabBLayout({ children }: { children: React.ReactNode }) {
  return <div className={`lab-b ${display.variable} ${body.variable}`}>{children}</div>
}
