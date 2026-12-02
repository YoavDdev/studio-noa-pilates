import { ButtonLink } from '@/components/site'

/** Shown instead of a page body when its data could not be loaded. */
export function LoadError({ href, what }: { href: string; what: string }) {
  return (
    <div className="border-t border-ink pt-8" role="alert">
      <p className="type-h4">לא הצלחנו לטעון את {what}</p>
      <p className="mt-2 text-ink-soft">ייתכן שזו תקלה רגעית. נסי לטעון את העמוד שוב.</p>
      <ButtonLink href={href} variant="secondary" size="sm" className="mt-6">
        טעינה מחדש
      </ButtonLink>
    </div>
  )
}
