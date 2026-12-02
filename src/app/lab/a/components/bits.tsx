import type { CSSProperties, ReactNode } from 'react'

/** Long thin arrow. Points "forward" — toward inline-end (left in RTL). */
export function Arrow({ className }: { className?: string }) {
  return (
    <svg
      className={`ke-arrow ${className ?? ''}`}
      viewBox="0 0 34 10"
      width="34"
      height="10"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M34 5H1M5.5 0.5 1 5l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1" />
    </svg>
  )
}

/**
 * Lines — display type split into hand-set lines, each inside a mask,
 * so headings can rise line by line (see [data-reveal] in a.css).
 */
export function Lines({ lines, start = 0 }: { lines: ReactNode[]; start?: number }) {
  return (
    <>
      {lines.map((line, i) => (
        <span className="ke-line" key={i}>
          <span className="ke-line-inner" style={{ '--i': start + i } as CSSProperties}>
            {line}
          </span>
        </span>
      ))}
    </>
  )
}

/** Numbered section marker: 01 ───── label */
export function SectionHead({ num, label, dark }: { num: string; label: string; dark?: boolean }) {
  return (
    <div className={`ke-sechead ${dark ? 'ke-sechead--dark' : ''}`} data-reveal="fade">
      <span className="ke-secnum" dir="ltr">
        {num}
      </span>
      <span className="ke-secrule" />
      <span className="ke-label">{label}</span>
    </div>
  )
}
