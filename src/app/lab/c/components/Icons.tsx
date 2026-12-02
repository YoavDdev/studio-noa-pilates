import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement>

const base = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
}

/** Brand mark: a low sun crossed by the wooden stick. */
export function Mark(props: P) {
  return (
    <svg viewBox="0 0 32 32" width="28" height="28" {...base} {...props}>
      <circle cx="16" cy="17" r="8.25" />
      <path d="M5 27 27 3" strokeWidth="1.75" />
    </svg>
  )
}

export function Play(props: P) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden focusable={false} {...props}>
      <path d="M8.2 5.3v13.4c0 .8.9 1.3 1.6.9l10.4-6.7c.6-.4.6-1.3 0-1.7L9.8 4.4c-.7-.4-1.6.1-1.6.9Z" fill="currentColor" />
    </svg>
  )
}

/** Points toward inline-end in RTL (left). Flip with CSS for the opposite side. */
export function Arrow(props: P) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" {...base} {...props}>
      <path d="M19 12H5m6-6-6 6 6 6" />
    </svg>
  )
}

export function Chevron(props: P) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" {...base} {...props}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

export function Close(props: P) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" {...base} {...props}>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  )
}

export function Check(props: P) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" {...base} {...props}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  )
}

export function Clock(props: P) {
  return (
    <svg viewBox="0 0 24 24" width="13" height="13" {...base} {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  )
}

/* ── Method pillars ───────────────────────────────────────── */

export function PillarIcon({ name, ...props }: P & { name: string }) {
  const p = { viewBox: '0 0 48 48', width: 44, height: 44, ...base, strokeWidth: 1.25, ...props }
  switch (name) {
    case 'breath':
      return (
        <svg {...p}>
          <circle cx="24" cy="24" r="5" />
          <circle cx="24" cy="24" r="11" opacity=".65" />
          <circle cx="24" cy="24" r="17.5" opacity=".35" />
        </svg>
      )
    case 'center':
      return (
        <svg {...p}>
          <path d="M24 5v38" opacity=".4" />
          <path d="M10 14c6 4 22 4 28 0M8 24c7 5 25 5 32 0M10 34c6 4 22 4 28 0" />
          <circle cx="24" cy="26" r="2.25" fill="currentColor" stroke="none" />
        </svg>
      )
    case 'stick':
      return (
        <svg {...p}>
          <path d="M8 42 40 6" strokeWidth="2" />
          <path d="M14 16c8-2 16 4 18 14" opacity=".55" />
          <circle cx="15" cy="12" r="3.25" />
        </svg>
      )
    case 'range':
      return (
        <svg {...p}>
          <path d="M6 34c6-16 30-16 36 0" />
          <path d="M12 34c4-9 20-9 24 0" opacity=".55" />
          <path d="M4 38h40" />
          <path d="M24 10v8m-3.5-4.5L24 10l3.5 3.5" />
        </svg>
      )
    default:
      return (
        <svg {...p}>
          <path d="M6 30c5-12 9 6 14-6s8 10 13-2 6 4 9 2" />
          <circle cx="24" cy="12" r="2.25" fill="currentColor" stroke="none" />
        </svg>
      )
  }
}

/* ── How it works ─────────────────────────────────────────── */

export function StepIcon({ n, ...props }: P & { n: string }) {
  const p = { viewBox: '0 0 48 48', width: 40, height: 40, ...base, strokeWidth: 1.25, ...props }
  if (n === '01')
    return (
      <svg {...p}>
        <circle cx="24" cy="17" r="7" />
        <path d="M9 41c1.500-9 7.500-13 15-13s13.500 4 15 13" />
      </svg>
    )
  if (n === '02')
    return (
      <svg {...p}>
        <rect x="6" y="10" width="36" height="24" rx="3" />
        <path d="M21 17.500v9l8-4.500-8-4.500Z" />
        <path d="M16 40h16" />
      </svg>
    )
  return (
    <svg {...p}>
      <path d="M5 38h38" />
      <path d="M9 38c0-3 3-5 7-5h16c4 0 7 2 7 5" opacity=".55" />
      <circle cx="24" cy="15" r="7" />
      <path d="M24 3v2.500M36 15h-2.500M14.500 15H12M32.500 6.500l-1.800 1.800M15.500 6.500l1.800 1.800" opacity=".7" />
    </svg>
  )
}
