import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import {
  Button,
  ButtonLink,
  Card,
  Chip,
  Field,
  LessonCard,
  Lines,
  PageShell,
  Placeholder,
  Rail,
  Reveal,
  Section,
  SectionHead,
} from '@/components/site'

// Living reference for docs/design-system.md — every shared component on one page.
// DEVELOPMENT ONLY: in a production build the route answers 404 (see the guard in the page).
// Not linked from the site, not indexed, disallowed in robots.txt.
export const metadata: Metadata = {
  title: 'מדריך עיצוב',
  robots: { index: false, follow: false },
}

const SWATCHES = [
  ['cream', 'bg-cream'],
  ['paper', 'bg-paper'],
  ['chalk', 'bg-chalk'],
  ['line', 'bg-line'],
  ['gold', 'bg-gold'],
  ['wood', 'bg-wood'],
  ['muted', 'bg-muted'],
  ['ink-soft', 'bg-ink-soft'],
  ['ink', 'bg-ink'],
] as const

const LESSONS = [
  { title: 'פתיחת כתפיים עם מקל', duration: 1440, level: 'כל הרמות', progress: 0.6, category: 'פלייסטיק' },
  { title: 'נשימה לפני שינה', duration: 540, level: 'מתחילות', progress: null, category: 'נשימה' },
  { title: 'חיזוק מרכז — שיעור ארוך עם כותרת שנשברת לשתי שורות', duration: 3000, level: 'מתקדמות', locked: true, category: 'כוח' },
  { title: 'זרימה חופשית', duration: 1260, level: 'כל הרמות', progress: 1, category: 'תנועה' },
  { title: 'שחרור גב תחתון', duration: 900, level: null, progress: 0.15, category: 'גמישות' },
  { title: 'קיר ומתיחת זרועות', duration: '18 דק׳', level: 'מתחילות', category: 'בבית' },
]

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-line py-10">
      <h3 className="type-label mb-6">{title}</h3>
      {children}
    </div>
  )
}

export default function StyleguidePage() {
  if (process.env.NODE_ENV === 'production') notFound()
  return (
    <PageShell
      width="full"
      flush
      eyebrow="פנימי"
      num="00"
      titleLines={['מדריך', 'עיצוב']}
      lead="כל הרכיבים המשותפים במקום אחד. נתוני הדוגמה בדף הזה אינם אמיתיים."
      actions={<ButtonLink href="/" variant="quiet" arrow>לדף הבית</ButtonLink>}
      className="pt-[clamp(2rem,5vw,4.5rem)]"
    >
      <Section size="compact" labelledBy="sg-foundations">
        <SectionHead num="01" label="יסודות" title="צבע וטיפוגרפיה" id="sg-foundations" />

        <Block title="צבעים">
          <ul className="grid grid-cols-3 gap-px border border-ink bg-ink sm:grid-cols-5 lg:grid-cols-9">
            {SWATCHES.map(([name, cls]) => (
              <li key={name} className="bg-cream">
                <div className={`${cls} aspect-[4/3]`} />
                <p className="p-2 text-xs text-ink-soft" dir="ltr">
                  {name}
                </p>
              </li>
            ))}
          </ul>
        </Block>

        <Block title="טיפוגרפיה">
          <div className="grid gap-6">
            <p className="type-display">תנועה</p>
            <p className="type-h1">כותרת עמוד</p>
            <p className="type-h2">כותרת מקטע</p>
            <p className="type-h3">כותרת משנה</p>
            <p className="type-h4">כותרת כרטיס</p>
            <p className="type-lead">משפט פתיחה דק, קצר ונושם.</p>
            <p className="type-h2">
              דק <span className="type-em">ומודגש</span> — <span className="type-num" dir="ltr">200 / 600</span>
            </p>
            <p className="type-label">
              Assistant · display 200 · heading 300 · body 400 · label 500 · strong 600
            </p>
            <p className="type-body">
              טקסט גוף רגיל. שורות באורך נוח לקריאה, ריווח נדיב, צבע דיו רך על רקע קרם.
            </p>
            <p className="type-label">תווית קטנה</p>
            <p className="type-latin" dir="ltr" lang="en">
              Latin tag
            </p>
          </div>
        </Block>
      </Section>

      <Section tone="paper" size="compact" labelledBy="sg-controls">
        <SectionHead num="02" label="פקדים" title="כפתורים, שבבים, שדות" id="sg-controls" />

        <Block title="Button / ButtonLink">
          <div className="flex flex-wrap items-center gap-4">
            <Button arrow>ראשי</Button>
            <Button variant="secondary">משני</Button>
            <Button variant="quiet" arrow>
              שקט
            </Button>
            <Button disabled>לא פעיל</Button>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <Button size="sm">קטן</Button>
            <Button size="md">בינוני</Button>
            <Button size="lg" arrow>
              גדול
            </Button>
          </div>
          <div className="on-dark mt-6 flex flex-wrap items-center gap-4 p-6">
            <Button tone="dark" arrow>
              ראשי על כהה
            </Button>
            <Button tone="dark" variant="secondary">
              משני על כהה
            </Button>
            <Button tone="dark" variant="quiet" arrow>
              שקט על כהה
            </Button>
          </div>
        </Block>

        <Block title="Chip">
          <div className="flex flex-wrap items-center gap-2">
            <Chip>24 דק׳</Chip>
            <Chip tone="solid">חדש</Chip>
            <Chip tone="gold">חסכון 17%</Chip>
            <Chip tone="paper">למנויות</Chip>
            <Chip size="sm">קטן</Chip>
            <Chip as="button" selected>
              מסנן פעיל
            </Chip>
            <Chip as="button">מסנן</Chip>
          </div>
        </Block>

        <Block title="Field">
          <form className="grid max-w-narrow gap-5">
            <Field label="שם מלא" name="sg-name" autoComplete="off" required />
            <Field label="אימייל" name="sg-email" type="email" hint="נשלח לכאן אישור הרשמה" />
            <Field label="סיסמה" name="sg-pass" type="password" error="הסיסמה קצרה מדי — לפחות 8 תווים" />
            <Field as="select" label="רמה" name="sg-level" defaultValue="all">
              <option value="all">כל הרמות</option>
              <option value="beginner">מתחילות</option>
            </Field>
            <Field as="textarea" label="הודעה" name="sg-msg" rows={3} optional />
          </form>
        </Block>
      </Section>

      <Section size="compact" labelledBy="sg-surfaces">
        <SectionHead num="03" label="משטחים" title="כרטיסים ותמונות" id="sg-surfaces" />

        <Block title="Card">
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <h4 className="type-h4">מסגרת דיו</h4>
              <p className="type-body mt-2">ברירת המחדל: קו דיו של פיקסל, בלי צל ובלי עיגול.</p>
            </Card>
            <Card tone="chalk" border="line">
              <h4 className="type-h4">קו שיער</h4>
              <p className="type-body mt-2">לפאנלים שקטים: פרופיל, טבלאות ניהול.</p>
            </Card>
            <Card tone="ink">
              <h4 className="type-h4">כהה</h4>
              <p className="type-body mt-2">הטקסט והתוויות מתהפכים לבד.</p>
              <Chip className="mt-4 self-start">שבב</Chip>
            </Card>
          </div>
        </Block>

        <Block title="Placeholder">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <Placeholder label="תמונת נועה — דיוקן" ratio="4/5" tone="linen" seed={0} />
            <Placeholder label="תנועה עם מקל" ratio="4/5" tone="sand" seed={1} />
            <Placeholder label="פרט — ידיים" ratio="4/5" tone="wood" seed={2} />
            <Placeholder label="אווירה — ערב" ratio="4/5" tone="ink" seed={3} />
          </div>
        </Block>

        <Block title="Reveal + Lines">
          <Reveal as="p" kind="lines" className="type-h2">
            <Lines lines={['כותרת שעולה', 'שורה אחר שורה']} />
          </Reveal>
        </Block>
      </Section>

      <Section size="compact" width="full" rule labelledBy="sg-library">
        <div className="ng-wrap">
          <SectionHead num="04" label="ספרייה" title="Rail + LessonCard" id="sg-library" />
        </div>
        <Rail title="המשיכי מאיפה שעצרת" count="6 שיעורים" href="/videos" eyebrow="בשבילך">
          {LESSONS.map((l, n) => (
            <LessonCard key={l.title} href="/videos" seed={n} tone={n % 2 ? 'linen' : 'sand'} {...l} />
          ))}
        </Rail>
        <Rail title="קצרים" size="sm" titleAs="h3">
          {LESSONS.map((l, n) => (
            <LessonCard key={l.title} href="/videos" seed={n + 2} tone="wood" title={l.title} duration={l.duration} />
          ))}
        </Rail>
      </Section>

      <Section tone="ink" size="compact" width="full" labelledBy="sg-dark">
        <div className="ng-wrap">
          <SectionHead num="05" label="על כהה" title="אותם רכיבים על דיו" id="sg-dark" />
        </div>
        <Rail title="חדש בספרייה" size="lg" href="/videos">
          {LESSONS.slice(0, 4).map((l, n) => (
            <LessonCard key={l.title} href="/videos" seed={n + 3} tone="ink" description="תיאור קצר של השיעור, עד שתי שורות." {...l} />
          ))}
        </Rail>
      </Section>
    </PageShell>
  )
}
