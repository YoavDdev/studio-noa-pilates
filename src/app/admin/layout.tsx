import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { AdminNav } from '@/components/admin/AdminNav'
import { requireAdminPage } from '@/components/admin/server'
import '@/components/admin/admin.css'

export const metadata: Metadata = {
  title: { default: 'ניהול', template: '%s · ניהול' },
  robots: { index: false, follow: false },
}

// Shared shell of the admin area: the section nav, then the page (each page renders its own <main> + h1).
export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdminPage()
  return (
    <>
      <AdminNav />
      {children}
    </>
  )
}
