'use client'

import Link from 'next/link'
import { useAuth } from '@/contexts/AuthContext'

const GUEST = [
  { href: '/login', label: 'כניסה' },
  { href: '/register', label: 'הרשמה' },
]
const MEMBER = [
  { href: '/profile', label: 'הפרופיל שלי' },
  { href: '/packages', label: 'המנוי שלי' },
]

/** The "account" column of the footer: sign-in / sign-up for guests, profile links once signed in. */
export function FooterAccountLinks() {
  const { user } = useAuth()
  return (
    <>
      {(user ? MEMBER : GUEST).map((l) => (
        <li key={l.href}>
          <Link href={l.href}>{l.label}</Link>
        </li>
      ))}
    </>
  )
}
