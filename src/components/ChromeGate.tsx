'use client'

import { usePathname } from 'next/navigation'

// Hides the site navbar/footer on /lab design explorations, which bring their own chrome.
export default function ChromeGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  if (pathname?.startsWith('/lab')) return null
  return <>{children}</>
}
