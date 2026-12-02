import type { CSSProperties, ReactNode } from 'react'

/**
 * Display type split into hand-set lines, each inside a mask, so a heading can
 * rise line by line. Put it inside <Reveal kind="lines"> (or <SectionHead lines>).
 * Without a Reveal parent it is just static, line-broken text.
 */
export function Lines({ lines, start = 0 }: { lines: ReactNode[]; start?: number }) {
  return (
    <>
      {lines.map((line, i) => (
        <span className="ng-line" key={i}>
          <span className="ng-line-inner" style={{ '--i': start + i } as CSSProperties}>
            {line}
          </span>
        </span>
      ))}
    </>
  )
}
