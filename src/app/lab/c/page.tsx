import Image from 'next/image'
import Link from 'next/link'
import type { CSSProperties } from 'react'
import Header from './components/Header'
import { Arrow, Check, Chevron, Clock, Mark, PillarIcon, Play, StepIcon } from './components/Icons'
import Placeholder from './components/Placeholder'
import Rail from './components/Rail'
import Spotlight from './components/Spotlight'
import Trailer from './components/Trailer'
import { CATEGORIES, DISCIPLINES, FAQ, LOVED_LESSONS, NEW_LESSONS, PILLARS, STEPS, type Lesson } from './data'

const d = (n: number) => ({ '--d': n }) as CSSProperties

const trailerFrame = (
  <Placeholder label="טריילר — וידאו רוחבי" ratio="16/9" tone="wood" motif="sun" sizes="(max-width: 960px) 100vw, 960px" />
)

export default function CinematicStudioPage() {
  return (
    <>
      <Spotlight />
      <Header />

      <main id="main">
        <Hero />
        <Library />
        <Method />
        <About />
        <Member />
        <Steps />
        <Quote />
        <Pricing />
        <Faq />
        <FinalCta />
      </main>

      <Footer />
    </>
  )
}

/* ═══════════════════════════════════════════════════════════
   HERO — film title card
   ═══════════════════════════════════════════════════════════ */
function Hero() {
  return (
    <section className="c-hero" aria-labelledby="hero-title">
      <div className="c-hero__media">
        <Placeholder
          fill
          label="תמונת פתיחה — נועה בסטודיו"
          src="/img/noa_guralnik_main.jpg"
          alt="נועה גורלניק מתרגלת עם מקל עץ בסטודיו שטוף אור"
          priority
          sizes="(max-width: 900px) 100vw, 60vw"
          objectPosition="50% 32%"
          className="c-hero__photo"
        />
      </div>
      <div className="c-leak c-leak--hero" aria-hidden />

      <div className="c-wrap c-hero__body">
        <p className="c-eyebrow c-in" style={d(0)}>
          <span className="c-eyebrow__rule" aria-hidden />
          מורה לתנועה ונשימה
        </p>

        <h1 id="hero-title" className="c-hero__title">
          <span className="c-line"><span style={d(0)}>נועה</span></span>{' '}
          <span className="c-line"><span style={d(1)}>גורלניק</span></span>
        </h1>

        <p className="c-hero__lede c-in" style={d(3)}>
          תנועה היא שפה.<br />
          גופנו הוא בית מקדש —<br />
          מרחב בטוח לגלות, לחקור, להתעורר.
        </p>

        <ul className="c-hero__meta c-in" style={d(4)} aria-label="על הספרייה">
          <li>ספריית שיעורים אונליין</li>
          <li>סרטונים חדשים כל שבוע</li>
          <li>לכל הרמות</li>
        </ul>

        <div className="c-hero__cta c-in" style={d(5)}>
          <Link href="/register" className="c-btn c-btn--gold">
            התחילי מסע
            <Arrow />
          </Link>
          <Trailer className="c-btn c-btn--glass" frame={trailerFrame}>
            <span className="c-btn__disc" aria-hidden><Play width={14} height={14} /></span>
            צפי בטריילר
          </Trailer>
        </div>
      </div>

      <div className="c-hero__card c-in" style={d(7)}>
        <Trailer className="c-tcard" frame={trailerFrame} ariaLabel="צפי בטריילר, דקה ועשרים וארבע שניות">
          <span className="c-tcard__thumb">
            <Placeholder label="פריים מהטריילר" ratio="16/9" tone="ember" motif="window" quiet />
            <span className="c-tcard__play" aria-hidden><Play /></span>
          </span>
          <span className="c-tcard__text">
            <span className="c-tcard__k">טריילר</span>
            <span className="c-tcard__t">תנועה היא שפה</span>
          </span>
          <span className="c-tcard__time" dir="ltr">1:24</span>
        </Trailer>
      </div>

      <div className="c-marquee" aria-label="תחומי התרגול">
        <ul className="c-marquee__track">
          {DISCIPLINES.map((x) => (<li key={x}>{x}</li>))}
          {DISCIPLINES.map((x) => (<li key={`b-${x}`} aria-hidden>{x}</li>))}
        </ul>
      </div>
    </section>
  )
}

/* ═══════════════════════════════════════════════════════════
   LIBRARY — rails + bento
   ═══════════════════════════════════════════════════════════ */
function LessonCard({ lesson }: { lesson: Lesson }) {
  return (
    <Link href="/videos" className="c-card">
      <div className="c-card__media">
        <Placeholder label="פריים מהשיעור" ratio="16/9" tone={lesson.tone} motif={lesson.motif} sizes="380px" />
        <span className="c-card__chips">
          {lesson.isNew && <span className="c-chip c-chip--gold">חדש</span>}
          <span className="c-chip"><Clock />{lesson.minutes} דק׳</span>
        </span>
        <span className="c-card__play" aria-hidden><Play /></span>
        <span className="c-card__scrub" aria-hidden><span /></span>
      </div>
      <span className="c-card__body">
        <span className="c-card__cat">{lesson.category}</span>
        <span className="c-card__title" role="heading" aria-level={4}>{lesson.title}</span>
        <span className="c-card__blurb">{lesson.blurb}</span>
        <span className="c-card__level">{lesson.level}</span>
      </span>
    </Link>
  )
}

function Library() {
  return (
    <section id="library" className="c-sec c-library" aria-labelledby="library-title">
      <div className="c-wrap c-head rv">
        <div>
          <p className="c-eyebrow"><span className="c-eyebrow__rule" aria-hidden />הספרייה</p>
          <h2 id="library-title" className="c-title">כל השיעורים.<br /><em>בקצב שלך.</em></h2>
        </div>
        <div className="c-head__side">
          <p>פילאטיס, פלייסטיק, נשימה ותנועה חופשית — מעשר דקות של שקט ועד שיעור מלא. בוחרת לפי מה שהגוף מבקש היום.</p>
          <Link href="/videos" className="c-link">לספריית השיעורים<Arrow /></Link>
        </div>
      </div>

      <Rail
        className="rv"
        label="שיעורים חדשים השבוע"
        header={<h3 className="c-rail__title">חדש השבוע<span className="c-rail__count">{NEW_LESSONS.length} שיעורים</span></h3>}
      >
        {NEW_LESSONS.map((l) => (
          <li key={l.id} className="c-rail__item"><LessonCard lesson={l} /></li>
        ))}
      </Rail>

      <Rail
        className="rv c-rail--rank"
        label="השיעורים האהובים ביותר החודש"
        header={<h3 className="c-rail__title">האהובים ביותר החודש</h3>}
      >
        {LOVED_LESSONS.map((l, i) => (
          <li key={l.id} className="c-rail__item c-rank">
            <span className="c-rank__n" aria-hidden>{i + 1}</span>
            <Link href="/videos" className="c-rank__card">
              <Placeholder label="פריים מהשיעור" ratio="3/4" tone={l.tone} motif={l.motif} sizes="220px" />
              <span className="c-rank__body">
                <span className="c-card__cat">{l.category}</span>
                <span className="c-rank__title" role="heading" aria-level={4}>
                  <span className="c-sr">מקום {i + 1}: </span>{l.title}
                </span>
                <span className="c-chip"><Clock />{l.minutes} דק׳</span>
              </span>
            </Link>
          </li>
        ))}
      </Rail>

      <div className="c-wrap c-bento-wrap">
        <h3 className="c-rail__title rv">לפי קטגוריה</h3>
        <ul className="c-bento">
          {CATEGORIES.map((c) => (
            <li key={c.slug} className={`c-bento__cell c-bento__cell--${c.slug} rv`}>
              <Link href="/videos" className={`c-tile c-tile--${c.slug}`} data-glow>
                <Placeholder fill label={`תמונת קטגוריה — ${c.name}`} ratio={c.slug === 'home' ? '1/1' : c.slug === 'breath' ? '2/1' : '4/3'} tone={c.tone} motif={c.motif} />
                <span className="c-tile__shade" aria-hidden />
                <span className="c-tile__body">
                  <span className="c-tile__count">{c.count} שיעורים</span>
                  <span className="c-tile__name" role="heading" aria-level={4}>{c.name}</span>
                  <span className="c-tile__blurb">{c.blurb}</span>
                  {c.subfolders && (
                    <span className="c-tile__subs">
                      {c.subfolders.map((s) => (<span key={s} className="c-chip">{s}</span>))}
                    </span>
                  )}
                </span>
                <span className="c-tile__go" aria-hidden><Arrow /></span>
              </Link>
            </li>
          ))}
          <li className="c-bento__cell c-bento__cell--all rv">
            <Link href="/videos" className="c-tile c-tile--all" data-glow>
              <span className="c-tile__body">
                <span className="c-tile__count">הספרייה המלאה</span>
                <span className="c-tile__name">לכל השיעורים</span>
                <span className="c-tile__blurb">סרטונים חדשים עולים כל שבוע.</span>
              </span>
              <span className="c-tile__go" aria-hidden><Arrow /></span>
            </Link>
          </li>
        </ul>
      </div>
    </section>
  )
}

/* ═══════════════════════════════════════════════════════════
   METHOD — the pillars
   ═══════════════════════════════════════════════════════════ */
function Method() {
  return (
    <section id="method" className="c-sec c-method" aria-labelledby="method-title">
      <div className="c-leak c-leak--method" aria-hidden />
      <div className="c-wrap c-method__grid">
        <div className="c-method__aside">
          <p className="c-eyebrow rv"><span className="c-eyebrow__rule" aria-hidden />השיטה</p>
          <h2 id="method-title" className="c-title rv">חמש דרכים<br /><em>לחזור אל הגוף.</em></h2>
          <p className="c-method__intro rv">
            אני מלמדת ממקום של הקשבה, הנאה ולא מאבק. כל שיעור בספרייה נשען על אותם חמישה עקרונות —
            ולכן אפשר להתחיל מכל אחד מהם.
          </p>
          <Placeholder
            className="c-method__ph rv"
            label="נועה מתרגלת עם המקל — אורך"
            ratio="4/5"
            tone="wood"
            motif="stick"
            sizes="(max-width: 900px) 100vw, 420px"
          />
        </div>

        <ol className="c-pillars">
          {PILLARS.map((p, i) => (
            <li key={p.key} className="c-pillar rv" data-glow>
              <span className="c-pillar__n" aria-hidden>0{i + 1}</span>
              <PillarIcon name={p.key} className="c-pillar__icon" />
              <div className="c-pillar__text">
                <h3 className="c-pillar__title">{p.title}<span lang="en" dir="ltr">{p.latin}</span></h3>
                <p>{p.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/* ═══════════════════════════════════════════════════════════
   ABOUT — light section
   ═══════════════════════════════════════════════════════════ */
function About() {
  return (
    <section id="about" className="c-sec c-light c-about" aria-labelledby="about-title">
      <div className="c-wrap c-about__grid">
        <div className="c-about__media rv">
          <Placeholder
            label="תמונת נועה — דיוקן"
            ratio="4/5"
            tone="cream"
            motif="sun"
            sizes="(max-width: 900px) 100vw, 520px"
          />
          <div className="c-about__note">
            <span className="c-about__note-k">2015</span>
            <span>השנה שבה התחלתי להדריך ולטפל</span>
          </div>
        </div>

        <div className="c-about__text">
          <p className="c-eyebrow rv"><span className="c-eyebrow__rule" aria-hidden />קצת עלי</p>
          <h2 id="about-title" className="c-title rv">נעים להכיר</h2>
          <p className="c-about__lead rv">אמא לשניים, בת 34, חיה את עולם התנועה מגיל 4.</p>
          <p className="c-about__body rv">
            מ-2015 נכנסתי להדריך אינספור אנשים ולטפל ממקום של הקשבה, הנאה ולא מאבק —
            ליצור חיבור של הרמוניה, אהבה וריפוי.
            יציאה לחקירה וגילויים, לשחרר את האוטומט שאנחנו חיים בו.
          </p>
          <ul className="c-tags rv" aria-label="תחומי התרגול">
            {DISCIPLINES.map((x) => (<li key={x}>{x}</li>))}
          </ul>
          <Link href="/videos" className="c-link c-link--ink rv">לשיעורים של נועה<Arrow /></Link>
        </div>
      </div>
    </section>
  )
}

/* ═══════════════════════════════════════════════════════════
   MEMBER — "continue where you stopped"
   ═══════════════════════════════════════════════════════════ */
function Member() {
  const week = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש']
  const done = [true, false, true, true, false, false, false]

  return (
    <section className="c-sec c-member" aria-labelledby="member-title">
      <div className="c-wrap c-member__grid">
        <div className="c-member__text">
          <p className="c-eyebrow rv"><span className="c-eyebrow__rule" aria-hidden />האזור האישי</p>
          <h2 id="member-title" className="c-title rv">ממשיכה<br /><em>מאיפה שעצרת.</em></h2>
          <p className="c-member__intro rv">
            עצרת באמצע שיעור כי הילדים התעוררו? הוא מחכה לך בדיוק באותה דקה — בטלפון, במחשב או בטלוויזיה.
          </p>
          <ul className="c-checks rv">
            <li><Check />המשך צפייה מכל מכשיר</li>
            <li><Check />כל הקטגוריות במקום אחד</li>
            <li><Check />שיעור חדש מחכה לך כל שבוע</li>
          </ul>
        </div>

        <div className="c-app rv" role="img" aria-label="הדמיה של האזור האישי: כרטיס המשך צפייה, מעקב שבועי ורשימת השיעורים הבאים">
          <div className="c-app__inner" aria-hidden data-glow>
            <div className="c-app__bar">
              <span className="c-app__hello">
                <span className="c-app__avatar">מ</span>
                <span><b>ערב טוב, מיכל</b><small>יום חמישי · 20:40</small></span>
              </span>
              <Mark className="c-app__mark" />
            </div>

            <div className="c-app__continue">
              <div className="c-app__thumb">
                <Placeholder label="פריים מהשיעור" ratio="16/9" tone="wood" motif="stick" />
                <span className="c-card__play c-card__play--on"><Play /></span>
                <span className="c-app__progress"><span /></span>
              </div>
              <div className="c-app__meta">
                <span className="c-card__cat">המשיכי מאיפה שעצרת</span>
                <b>פלייסטיק בבית · פתיחת כתפיים</b>
                <small>נותרו 9 דקות מתוך 24</small>
                <span className="c-btn c-btn--gold c-btn--sm"><Play width={12} height={12} />המשיכי לתרגל</span>
              </div>
            </div>

            <div className="c-app__row">
              <div className="c-app__panel">
                <span className="c-card__cat">השבוע שלך</span>
                <ul className="c-app__week">
                  {week.map((w, i) => (
                    <li key={w} className={done[i] ? 'is-done' : i === 4 ? 'is-today' : ''}>
                      <span />{w}
                    </li>
                  ))}
                </ul>
                <small>3 תרגולים · 54 דקות</small>
              </div>
              <div className="c-app__panel">
                <span className="c-card__cat">הבא בתור</span>
                <ul className="c-app__next">
                  <li><span className="c-app__dot c-app__dot--a" /><span><b>נשימה שמרככת את הצלעות</b><small>12 דק׳ · נשימה</small></span></li>
                  <li><span className="c-app__dot c-app__dot--b" /><span><b>חיזוק זרועות מול קיר</b><small>18 דק׳ · בבית</small></span></li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ═══════════════════════════════════════════════════════════
   STEPS — how it works
   ═══════════════════════════════════════════════════════════ */
function Steps() {
  return (
    <section className="c-sec c-steps" aria-labelledby="steps-title">
      <div className="c-wrap">
        <div className="c-steps__head">
          <p className="c-eyebrow rv"><span className="c-eyebrow__rule" aria-hidden />איך זה עובד</p>
          <h2 id="steps-title" className="c-title rv">שלושה צעדים,<br /><em>והמזרן פרוש.</em></h2>
        </div>
        <ol className="c-steps__list">
          {STEPS.map((s) => (
            <li key={s.n} className="c-step rv">
              <span className="c-step__n" aria-hidden>{s.n}</span>
              <span className="c-step__icon"><StepIcon n={s.n} /></span>
              <h3 className="c-step__title">{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/* ═══════════════════════════════════════════════════════════
   QUOTE
   ═══════════════════════════════════════════════════════════ */
function Quote() {
  return (
    <section className="c-sec c-quote" aria-label="ציטוט">
      <div className="c-leak c-leak--quote" aria-hidden />
      <figure className="c-wrap c-quote__fig">
        <span className="c-quote__mark" aria-hidden>״</span>
        <blockquote className="rv">
          <p>
            מזמינה אתכם להתאהב בעצמכם מחדש —<br />
            מרחב בטוח להיות בנוכחות,<br />
            ולגלות תוך המסע המטורף<br />
            <em>התעוררות חדשה.</em>
          </p>
        </blockquote>
        <figcaption className="c-quote__by rv">
          <Image src="/img/noa_about.jpg" alt="" width={56} height={56} className="c-quote__avatar" />
          <span><b>נועה גורלניק</b><small>מורה לתנועה ונשימה</small></span>
        </figcaption>
      </figure>
    </section>
  )
}

/* ═══════════════════════════════════════════════════════════
   PRICING — light section
   ═══════════════════════════════════════════════════════════ */
function Pricing() {
  return (
    <section id="pricing" className="c-sec c-light c-pricing" aria-labelledby="pricing-title">
      <div className="c-wrap">
        <div className="c-pricing__head">
          <p className="c-eyebrow rv"><span className="c-eyebrow__rule" aria-hidden />הצטרפי</p>
          <h2 id="pricing-title" className="c-title rv">בחרי את המנוי שלך</h2>
          <p className="rv">גישה בלתי מוגבלת לכל השיעורים — ביטול בכל עת.</p>
        </div>

        <div className="c-plans">
          <article className="c-plan rv" aria-labelledby="plan-m">
            <h3 id="plan-m" className="c-plan__name">מנוי חודשי</h3>
            <p className="c-plan__price"><span className="c-plan__cur">₪</span>99<small>לחודש</small></p>
            <p className="c-plan__note">ביטול בכל עת</p>
            <ul className="c-plan__list">
              {['גישה לכל השיעורים', 'סרטונים חדשים כל שבוע', 'ביטול בכל עת'].map((f) => (
                <li key={f}><Check />{f}</li>
              ))}
            </ul>
            <Link href="/packages" className="c-btn c-btn--ink c-btn--block">הצטרפי עכשיו</Link>
          </article>

          <article className="c-plan c-plan--year rv" aria-labelledby="plan-y" data-glow>
            <div className="c-plan__top">
              <h3 id="plan-y" className="c-plan__name">מנוי שנתי</h3>
              <span className="c-chip c-chip--gold">חסכון 17%</span>
            </div>
            <p className="c-plan__price"><span className="c-plan__cur">₪</span>990<small>לשנה</small></p>
            <p className="c-plan__note">במקום <s>₪1,188</s> · יוצא ₪82.5 לחודש</p>
            <ul className="c-plan__list">
              {['כל יתרונות המנוי החודשי', 'חסכון של ₪198 בשנה', 'תשלום אחד — שנה שלמה של תרגול'].map((f) => (
                <li key={f}><Check />{f}</li>
              ))}
            </ul>
            <Link href="/packages" className="c-btn c-btn--gold c-btn--block">הצטרפי ושמרי</Link>
          </article>
        </div>
      </div>
    </section>
  )
}

/* ═══════════════════════════════════════════════════════════
   FAQ
   ═══════════════════════════════════════════════════════════ */
function Faq() {
  return (
    <section className="c-sec c-faq" aria-labelledby="faq-title">
      <div className="c-wrap c-faq__grid">
        <div className="c-faq__head">
          <p className="c-eyebrow rv"><span className="c-eyebrow__rule" aria-hidden />שאלות נפוצות</p>
          <h2 id="faq-title" className="c-title rv">לפני<br /><em>שמתחילות.</em></h2>
        </div>
        <div className="c-faq__list">
          {FAQ.map((f) => (
            <details key={f.q} className="c-qa rv" name="lab-c-faq">
              <summary>
                <span>{f.q}</span>
                <Chevron className="c-qa__chev" />
              </summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ═══════════════════════════════════════════════════════════
   FINAL CTA
   ═══════════════════════════════════════════════════════════ */
function FinalCta() {
  return (
    <section className="c-final" aria-labelledby="final-title">
      <div className="c-final__sun" aria-hidden />
      <div className="c-wrap c-final__body">
        <p className="c-eyebrow rv"><span className="c-eyebrow__rule" aria-hidden />הסטודיו פתוח</p>
        <h2 id="final-title" className="c-final__title rv">הגוף שלך<br /><em>כבר יודע את הדרך.</em></h2>
        <p className="c-final__sub rv">₪99 לחודש · גישה לכל הספרייה · ביטול בכל עת</p>
        <div className="c-final__cta rv">
          <Link href="/register" className="c-btn c-btn--gold c-btn--lg">התחילי מסע<Arrow /></Link>
          <Link href="/videos" className="c-btn c-btn--glass c-btn--lg">לספריית השיעורים</Link>
        </div>
      </div>
    </section>
  )
}

/* ═══════════════════════════════════════════════════════════
   FOOTER
   ═══════════════════════════════════════════════════════════ */
function Footer() {
  return (
    <footer className="c-footer">
      <div className="c-wrap c-footer__grid">
        <div className="c-footer__brand">
          <span className="c-logo">
            <Mark className="c-logo__mark" />
            <span className="c-logo__word">נועה גורלניק</span>
          </span>
          <p>מורה לתנועה ונשימה. ספריית שיעורים אונליין — פילאטיס, פלייסטיק, נשימה ותנועה חופשית.</p>
        </div>
        <nav className="c-footer__nav" aria-label="ניווט תחתון">
          <ul>
            <li><Link href="/videos">שיעורים</Link></li>
            <li><a href="#method">השיטה</a></li>
            <li><Link href="/packages">מנויים</Link></li>
          </ul>
          <ul>
            <li><Link href="/login">כניסה</Link></li>
            <li><Link href="/register">הרשמה</Link></li>
          </ul>
          <ul>
            <li><Link href="/terms">תקנון</Link></li>
            <li><Link href="/privacy">פרטיות</Link></li>
          </ul>
        </nav>
      </div>
      <div className="c-wrap c-footer__base">
        <span>© 2026 נועה גורלניק · כל הזכויות שמורות</span>
        <span className="c-footer__lab">כיוון C — Cinematic Studio</span>
      </div>
    </footer>
  )
}
