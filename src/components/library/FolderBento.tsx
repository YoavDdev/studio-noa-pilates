import Link from 'next/link'
import { Arrow, Chip, Placeholder, type PlaceholderTone } from '@/components/site'
import { lessonsLabel } from './format'

export type BentoFolder = {
  name: string
  href: string
  subtitle: string
  imageUrl: string | null
  /** CSS object-position of the image */
  imagePosition?: string
  lessonCount: number
  topics: string[]
}

const TONES: PlaceholderTone[] = ['linen', 'sand', 'wood', 'ink']
const MAX_TOPICS = 4
const pad = (n: number) => String(n).padStart(2, '0')

/** Image ratio per column span, chosen so tiles in one row end up the same height. */
const RATIO: Record<number, string> = { 12: '3/1', 7: '7/4', 5: '5/4', 4: '4/3' }

/**
 * Column spans (of 12) for n tiles: rows of two (7+5, mirrored every other
 * time) and rows of three (4+4+4), arranged so the last row is always full.
 */
function bentoSpans(count: number): number[] {
  const spans: number[] = []
  let left = count
  let pair = true
  let mirrored = false
  while (left > 0) {
    if (left === 1) {
      spans.push(12)
      left -= 1
    } else if (left === 3 || (!pair && left !== 2 && left !== 4)) {
      spans.push(4, 4, 4)
      left -= 3
      pair = true
    } else {
      spans.push(...(mirrored ? [5, 7] : [7, 5]))
      mirrored = !mirrored
      left -= 2
      pair = false
    }
  }
  return spans
}

/** Bento of the top-level folders: image (or designed placeholder), subtitle, lesson count, subfolder tags. */
export function FolderBento({ folders }: { folders: BentoFolder[] }) {
  const spans = bentoSpans(folders.length)
  return (
    <ul className="lib-bento">
      {folders.map((folder, i) => {
        const rest = folder.topics.length - MAX_TOPICS
        return (
          <li key={folder.href} data-span={spans[i]}>
            <Link href={folder.href} className="lib-tile">
              <Placeholder
                label={`תמונת קטגוריה — ${folder.name}`}
                ratio={RATIO[spans[i]]}
                src={folder.imageUrl}
                objectPosition={folder.imagePosition}
                alt=""
                tone={TONES[i % TONES.length]}
                seed={i}
                sizes={`(max-width: 767px) 92vw, ${Math.round((spans[i] / 12) * 100)}vw`}
              />
              <div className="lib-tile-body">
                <div className="lib-tile-head">
                  <span className="lib-tile-num" dir="ltr">
                    {pad(i + 1)}
                  </span>
                  <h3 className="type-h3 lib-tile-name">{folder.name}</h3>
                </div>
                {folder.subtitle && <p className="lib-tile-text">{folder.subtitle}</p>}
                {folder.topics.length > 0 && (
                  <div className="lib-tile-tags">
                    {folder.topics.slice(0, MAX_TOPICS).map((topic) => (
                      <Chip key={topic} size="sm">
                        {topic}
                      </Chip>
                    ))}
                    {rest > 0 && (
                      <Chip size="sm">
                        <span dir="ltr">+{rest}</span>
                      </Chip>
                    )}
                  </div>
                )}
                <div className="lib-tile-foot">
                  <span className="lib-tile-count">{lessonsLabel(folder.lessonCount)}</span>
                  <Arrow />
                </div>
              </div>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
