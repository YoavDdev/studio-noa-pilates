import Link from 'next/link'
import type { ReactNode } from 'react'
import { Chevron } from '@/components/site'

/** Text link that points back (chevron toward inline-start). `dark` on ink surfaces. */
export function BackLink({ href, dark, children }: { href: string; dark?: boolean; children: ReactNode }) {
  return (
    <Link href={href} className={`ng-textlink lib-back ${dark ? 'ng-textlink--dark' : ''}`} data-size="sm">
      <Chevron back size={14} />
      <span>{children}</span>
    </Link>
  )
}
