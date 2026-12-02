'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Container } from '@/components/site'

const TABS = [
  { href: '/admin', label: 'סקירה' },
  { href: '/admin/users', label: 'לקוחות' },
  { href: '/admin/folders', label: 'תיקיות' },
  { href: '/admin/messages', label: 'הודעות וניוזלטר' },
  { href: '/admin/billing', label: 'חיבור תשלומים' },
]

/** Section nav of the admin area: one always-visible strip, scrolls sideways if it ever overflows. */
export function AdminNav() {
  const pathname = usePathname()
  const isCurrent = (href: string) => (href === '/admin' ? pathname === '/admin' : pathname.startsWith(href))

  return (
    <nav className="adm-nav" aria-label="אזור הניהול">
      <Container width="content">
        <ul className="adm-tabs">
          {TABS.map((tab) => (
            <li key={tab.href}>
              <Link href={tab.href} className="adm-tab" aria-current={isCurrent(tab.href) ? 'page' : undefined}>
                {tab.label}
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </nav>
  )
}
