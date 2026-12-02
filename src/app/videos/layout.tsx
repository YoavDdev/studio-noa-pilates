import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { ConsentGate } from '@/components/library/ConsentGate'
import '@/components/library/library.css'

// Behind a sign-in: nothing here is for search engines.
export const metadata: Metadata = { robots: { index: false, follow: false } }

/** Member library shell: the pages, plus the one-time consent dialog for members who have not accepted the current documents. */
export default function VideosLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <ConsentGate />
    </>
  )
}
