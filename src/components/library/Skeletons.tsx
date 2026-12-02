// Loading skeletons that hold the exact shape of the page they stand in for
// (same grid, same ratios), so nothing jumps when the content arrives.

const many = (n: number) => Array.from({ length: n }, (_, i) => i)

function SkeletonCard() {
  return (
    <div className="lib-sk-card">
      <span className="lib-sk lib-sk-media" />
      <span className="lib-sk lib-sk-line" data-w="40" />
      <span className="lib-sk lib-sk-line lib-sk-line--title" data-w="80" />
    </div>
  )
}

export function GridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div aria-hidden="true">
      <div className="lib-sk-chips">
        {many(4).map((i) => (
          <span key={i} className="lib-sk lib-sk-chip" />
        ))}
      </div>
      <ul className="lib-grid">
        {many(count).map((i) => (
          <li key={i}>
            <SkeletonCard />
          </li>
        ))}
      </ul>
    </div>
  )
}

export function BentoSkeleton() {
  return (
    <ul className="lib-bento" aria-hidden="true">
      {[7, 5, 4, 4, 4].map((span, i) => (
        <li key={i} data-span={span}>
          <div className="lib-sk-card lib-sk-card--tile">
            <span className="lib-sk lib-sk-media" data-span={span} />
            <span className="lib-sk lib-sk-line lib-sk-line--title" data-w="40" />
            <span className="lib-sk lib-sk-line" data-w="80" />
          </div>
        </li>
      ))}
    </ul>
  )
}

export function RailSkeleton() {
  return (
    <div className="ng-wrap lib-sk-rail" aria-hidden="true">
      {many(4).map((i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  )
}

/** Dark stage with a 16:9 frame + the title block, as on the lesson page. */
export function StageSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="lib-stage on-dark">
        <div className="lib-stage-inner">
          <div className="lib-player lib-sk-stage" />
          <div className="ng-wrap lib-stage-bar">
            <span className="lib-sk lib-sk-line lib-sk--dark" data-w="20" />
            <span className="lib-sk lib-sk-chip lib-sk--dark" />
          </div>
        </div>
      </div>
      <div className="ng-wrap lib-sk-lessonhead" data-width="content">
        <span className="lib-sk lib-sk-line" data-w="20" />
        <span className="lib-sk lib-sk-line lib-sk-line--h1" data-w="60" />
        <span className="lib-sk lib-sk-line" data-w="40" />
      </div>
    </div>
  )
}
