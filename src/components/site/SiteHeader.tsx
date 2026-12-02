'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { motion, useMotionValueEvent, useScroll } from 'motion/react'
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import toast from 'react-hot-toast'
import { BRAND, PRICES, SITE } from '@/config/site'
import { useAuth } from '@/contexts/AuthContext'
import NotificationBell from '@/components/NotificationBell'
import { ButtonLink } from './Button'
import { Brand } from './icons'
import { useEnhanced } from './motion'

type NavItem = { href: string; label: string }

function isAdminProfile(profile: unknown) {
  const p = profile as { is_admin?: boolean | null; user_type?: string | null; subscription_id?: string | null } | null
  return !!p && (p.is_admin === true || p.user_type === 'admin' || p.subscription_id === 'Admin')
}

/** In-page anchors are plain <a> so the browser / Lenis handles the scroll. */
function NavLink({
  item,
  current,
  className,
  onClick,
  children,
}: {
  item: NavItem
  current: boolean
  className?: string
  onClick?: () => void
  children?: ReactNode
}) {
  const body = children ?? item.label
  return item.href.startsWith('#') ? (
    <a href={item.href} className={className} onClick={onClick}>
      {body}
    </a>
  ) : (
    <Link href={item.href} className={className} aria-current={current ? 'page' : undefined} onClick={onClick}>
      {body}
    </Link>
  )
}

/**
 * Fixed site header. Steps aside while scrolling down, returns on the way up.
 * Auth-aware navigation, accessible full-screen menu below 1024px.
 * Rendered once in the root layout (with a spacer — see `.ng-header-spacer`).
 */
export function SiteHeader({
  progress,
}: {
  /** Gold reading-progress line under the header. Default: only on the homepage. */
  progress?: boolean
}) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, profile, signOut } = useAuth()
  const [scrolled, setScrolled] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [open, setOpen] = useState(false)
  const burgerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const enhanced = useEnhanced()
  const { scrollY, scrollYProgress } = useScroll()

  const isHome = pathname === '/'
  const showProgress = progress ?? isHome
  // On the homepage these are in-page anchors (smooth scroll, no navigation).
  const anchor = (id: string, fallback: string) => (isHome ? `#${id}` : fallback)

  const nav: NavItem[] = user
    ? [
        { href: '/videos', label: 'שיעורים' },
        { href: '/videos/explore', label: 'חיפוש' },
        { href: '/profile', label: 'פרופיל' },
        ...(isAdminProfile(profile) ? [{ href: '/admin', label: 'ניהול' }] : []),
      ]
    : [
        { href: anchor('about', '/#about'), label: 'על נועה' },
        { href: anchor('library', '/#library'), label: 'שיעורים' },
        { href: anchor('method', '/#method'), label: 'השיטה' },
        { href: anchor('pricing', '/packages'), label: 'מנויים' },
      ]

  const isCurrent = (href: string) => {
    if (!href.startsWith('/') || href.includes('#')) return false
    if (href === '/videos') return pathname === '/videos' || (pathname.startsWith('/videos/') && !pathname.startsWith('/videos/explore'))
    return pathname === href || pathname.startsWith(`${href}/`)
  }

  useMotionValueEvent(scrollY, 'change', (y) => {
    const prev = scrollY.getPrevious() ?? 0
    setScrolled(y > 24)
    if (y > 480 && y > prev + 2) setHidden(true)
    else if (y < prev - 2 || y <= 480) setHidden(false)
  })

  const close = useCallback((restoreFocus = true) => {
    setOpen(false)
    if (restoreFocus) burgerRef.current?.focus()
  }, [])

  // A navigation always closes the menu and brings the header back.
  const [lastPath, setLastPath] = useState(pathname)
  if (lastPath !== pathname) {
    setLastPath(pathname)
    setOpen(false)
    setHidden(false)
  }

  // While the menu is open: lock scroll, trap focus, close on Escape / desktop width.
  useEffect(() => {
    if (!open) return
    const html = document.documentElement
    html.style.overflow = 'hidden'
    // Keep assistive tech out of the page behind the open menu.
    const behind = Array.from(document.querySelectorAll<HTMLElement>('#main, main, footer'))
    behind.forEach((el) => el.setAttribute('inert', ''))

    menuRef.current?.querySelector<HTMLElement>('a, button')?.focus()

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        close()
        return
      }
      if (e.key !== 'Tab') return
      const items = [
        burgerRef.current,
        ...Array.from(menuRef.current?.querySelectorAll<HTMLElement>('a, button') ?? []),
      ].filter((el): el is HTMLButtonElement | HTMLElement => !!el)
      if (items.length === 0) return
      const current = items.indexOf(document.activeElement as HTMLElement)
      const next = e.shiftKey ? (current - 1 + items.length) % items.length : (current + 1) % items.length
      e.preventDefault()
      items[next].focus()
    }

    const wide = window.matchMedia('(min-width: 1024px)')
    const onWide = () => wide.matches && close(false)

    document.addEventListener('keydown', onKey)
    wide.addEventListener('change', onWide)
    return () => {
      html.style.overflow = ''
      behind.forEach((el) => el.removeAttribute('inert'))
      document.removeEventListener('keydown', onKey)
      wide.removeEventListener('change', onWide)
    }
  }, [open, close])

  const handleSignOut = async () => {
    setOpen(false)
    try {
      await signOut()
      toast.success('התנתקת בהצלחה')
      router.push('/')
    } catch {
      toast.error('ההתנתקות נכשלה, נסי שוב')
    }
  }

  const dismiss = useCallback(() => setOpen(false), [])

  const menuItems: NavItem[] = user ? nav : [...nav, { href: '/login', label: 'כניסה' }]
  const pad = (n: number) => String(n).padStart(2, '0')

  return (
    <>
      <a className="ng-skip" href="#main">
        דלגי לתוכן
      </a>

      <header
        className="ng-header"
        data-scrolled={scrolled || undefined}
        data-hidden={(hidden && !open) || undefined}
        data-open={open || undefined}
      >
        <div className="ng-header-in">
          <Link href="/" className="ng-wordmark" aria-label={`${SITE.name} — לדף הבית`}>
            <Brand name={SITE.name} logo={BRAND.logo} logoOnDark={BRAND.logoOnDark} />
          </Link>

          <nav className="ng-nav" aria-label="ניווט ראשי">
            {nav.map((item) => (
              <NavLink key={item.href} item={item} current={isCurrent(item.href)} className="ng-navlink" />
            ))}
          </nav>

          <div className="ng-header-actions">
            {user ? (
              <>
                {/* In the header bar itself, so it is reachable on desktop and next to the burger on mobile */}
                <NotificationBell />
                <button type="button" className="ng-navlink ng-navlink--desk" onClick={handleSignOut}>
                  התנתקות
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="ng-navlink ng-navlink--desk"
                  aria-current={pathname === '/login' ? 'page' : undefined}
                >
                  כניסה
                </Link>
                <ButtonLink href="/register" size="sm" className="ng-header-cta">
                  התחילי מסע
                </ButtonLink>
              </>
            )}
            <button
              ref={burgerRef}
              type="button"
              className="ng-burger"
              aria-expanded={open}
              aria-controls="site-menu"
              aria-label={open ? 'סגירת תפריט' : 'פתיחת תפריט'}
              onClick={() => setOpen((v) => !v)}
            >
              <span />
              <span />
            </button>
          </div>
        </div>

        {showProgress && (
          <motion.span
            className="ng-progress"
            aria-hidden="true"
            style={enhanced ? { scaleX: scrollYProgress } : { scaleX: 0 }}
          />
        )}
      </header>
      <div className="ng-header-spacer" aria-hidden="true" />

      <div
        id="site-menu"
        ref={menuRef}
        className="ng-menu"
        data-open={open || undefined}
        inert={!open}
        data-lenis-prevent
      >
        <nav aria-label="תפריט נייד">
          <ul className="ng-menu-list">
            {menuItems.map((item, i) => (
              <li key={item.href} style={{ '--i': i } as CSSProperties}>
                <NavLink item={item} current={isCurrent(item.href)} onClick={dismiss}>
                  <span className="ng-menu-num" dir="ltr" aria-hidden="true">
                    {pad(i + 1)}
                  </span>
                  <span className="ng-menu-word">{item.label}</span>
                </NavLink>
              </li>
            ))}
            {user && (
              <li style={{ '--i': menuItems.length } as CSSProperties}>
                <button type="button" onClick={handleSignOut}>
                  <span className="ng-menu-num" dir="ltr" aria-hidden="true">
                    {pad(menuItems.length + 1)}
                  </span>
                  <span className="ng-menu-word">התנתקות</span>
                </button>
              </li>
            )}
          </ul>
        </nav>
        {!user && (
          <div className="ng-menu-foot">
            <ButtonLink href="/register" block onClick={dismiss}>
              התחילי מסע
            </ButtonLink>
            <p>
              <span dir="ltr">₪{PRICES.monthly}</span> לחודש · ביטול בכל עת
            </p>
          </div>
        )}
        <span className="ng-stick ng-menu-stick" aria-hidden="true" />
      </div>
    </>
  )
}
