import Image from 'next/image'
import Link from 'next/link'
import type { CSSProperties } from 'react'
import { Arrow, Lines, SectionHead } from './components/bits'
import { Header, Mark } from './components/Header'
import { Library } from './components/Library'
import { Magnetic, MotionRoot, ScrollRule, ScrollShift, ScrollWords } from './components/motion'
import { Placeholder } from './components/Placeholder'
import { DISCIPLINES, FAQ, PILLARS, PLANS, QUOTE_LINES, STEPS } from './data'

const i = (n: number) => ({ '--i': n }) as CSSProperties

export default function KineticEditorialHome() {
  return (
    <MotionRoot>
      <Header />

      <main id="main">
        {/* ═════════ HERO ═════════ */}
        <section className="ke-hero" aria-labelledby="ke-hero-title">
          <div className="ke-hero-meta">
            <p className="ke-label">מורה לתנועה ונשימה</p>
            <p className="ke-label ke-hero-meta-end">ספריית שיעורים אונליין</p>
          </div>

          <h1 id="ke-hero-title" className="ke-hero-title">
            <span className="ke-line">
              <span className="ke-line-inner" style={i(0)}>
                נועה
              </span>
            </span>
            <span className="ke-line ke-hero-title-2">
              <span className="ke-line-inner" style={i(1)}>
                גורלניק
              </span>
            </span>
          </h1>

          <div className="ke-hero-photo">
            <Placeholder
              label="תמונת נועה — תנועה עם מקל"
              ratio="2/3"
              src="/img/noa_guralnik_main.jpg"
              alt="נועה גורלניק בתנוחת משולש עם מקל עץ, בסטודיו מואר באור טבעי"
              parallax
              priority
              sizes="(max-width: 1023px) 70vw, 32vw"
              objectPosition="50% 40%"
            />
            <p className="ke-hero-photo-cap ke-label" aria-hidden="true">
              <span dir="ltr">Flystick</span>
              <span>סטודיו, אור טבעי</span>
            </p>
          </div>

          <span className="ke-stick ke-hero-stick" aria-hidden="true" />

          <div className="ke-hero-foot">
            <p className="ke-hero-poem">
              <Lines
                start={3}
                lines={['תנועה היא שפה.', 'גופנו הוא בית מקדש —', 'מרחב בטוח לגלות, לחקור, להתעורר.']}
              />
            </p>
            <div className="ke-hero-cta">
              <Magnetic>
                <Link href="/register" className="ke-btn">
                  <span>התחילי מסע</span>
                  <Arrow />
                </Link>
              </Magnetic>
              <Link href="/videos" className="ke-btn ke-btn--ghost">
                <span>לספריית השיעורים</span>
              </Link>
            </div>
          </div>
        </section>

        {/* ═════════ MARQUEE ═════════ */}
        <div className="ke-marquee">
          <p className="ke-sr">{DISCIPLINES.join(', ')}</p>
          <div className="ke-marquee-track" aria-hidden="true">
            {[0, 1].map((copy) => (
              <ul key={copy}>
                {DISCIPLINES.map((d, n) => (
                  <li key={d} data-outline={n % 2 === 1 || undefined}>
                    <span>{d}</span>
                    <i />
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>

        {/* ═════════ 01 · ABOUT ═════════ */}
        <section id="about" className="ke-sec ke-about" aria-labelledby="ke-about-title">
          <div className="ke-wrap">
            <SectionHead num="01" label="קצת עלי" />
            <div className="ke-about-grid">
              <div className="ke-about-text">
                <h2 id="ke-about-title" className="ke-display" data-reveal>
                  <Lines lines={['נעים', 'להכיר']} />
                </h2>
                <p className="ke-lead" data-reveal="fade">
                  אמא לשניים, בת 34, חיה את עולם התנועה מגיל 4.
                </p>
                <p className="ke-body" data-reveal="fade" style={i(1)}>
                  מ-2015 נכנסתי להדריך אינספור אנשים ולטפל ממקום של הקשבה, הנאה ולא מאבק — ליצור חיבור של
                  הרמוניה, אהבה וריפוי. יציאה לחקירה וגילויים, לשחרר את האוטומט שאנחנו חיים בו.
                </p>
                <dl className="ke-facts" data-reveal="fade" style={i(2)}>
                  <div>
                    <dt>בתנועה מגיל</dt>
                    <dd dir="ltr">4</dd>
                  </div>
                  <div>
                    <dt>מדריכה משנת</dt>
                    <dd dir="ltr">2015</dd>
                  </div>
                  <div>
                    <dt>דיסציפלינות</dt>
                    <dd dir="ltr">{DISCIPLINES.length}</dd>
                  </div>
                </dl>
              </div>

              <div className="ke-about-media">
                <div className="ke-frame" data-reveal="frame">
                  <Placeholder
                    label="תמונת נועה — דיוקן"
                    ratio="4/5"
                    tone="sand"
                    seed={0}
                    parallax
                    sizes="(max-width: 1023px) 80vw, 36vw"
                  />
                </div>
                <ScrollShift from="18%" to="-18%" className="ke-about-detail">
                  <Placeholder label="פרט — ידיים על המקל" ratio="1/1" tone="wood" seed={2} sizes="30vw" />
                </ScrollShift>
              </div>
            </div>
          </div>
        </section>

        {/* ═════════ 02 · METHOD ═════════ */}
        <section id="method" className="ke-sec ke-method" aria-labelledby="ke-method-title">
          <div className="ke-wrap ke-method-grid">
            <div className="ke-method-aside">
              <SectionHead num="02" label="השיטה" />
              <h2 id="ke-method-title" className="ke-h2" data-reveal>
                <Lines lines={['תנועה ממקום', 'של הקשבה,', 'לא של מאבק.']} />
              </h2>
              <p className="ke-body" data-reveal="fade">
                חמישה עקרונות שחוזרים בכל שיעור. לא עוד אימון שצריך לשרוד, אלא שיטה שמלמדת את הגוף לנוע טוב
                יותר, לנשום עמוק יותר ולהרגיש בבית.
              </p>
              <div className="ke-method-media ke-frame" data-reveal="frame">
                <Placeholder
                  label="נועה מדגימה — עבודה עם מקל"
                  ratio="3/2"
                  tone="linen"
                  seed={5}
                  parallax
                  sizes="(max-width: 1023px) 90vw, 34vw"
                />
              </div>
            </div>

            <ol className="ke-pillars">
              {PILLARS.map((p, n) => (
                <li key={p.name} className="ke-pillar" data-reveal="fade">
                  <span className="ke-pillar-num" dir="ltr">
                    0{n + 1}
                  </span>
                  <div className="ke-pillar-main">
                    <h3>
                      {p.name}
                      <span className="ke-latin" dir="ltr" lang="en">
                        {p.latin}
                      </span>
                    </h3>
                    <p>{p.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ═════════ 03 · LIBRARY ═════════ */}
        <Library />

        {/* ═════════ 04 · HOW IT WORKS ═════════ */}
        <section className="ke-sec ke-how" aria-labelledby="ke-how-title">
          <div className="ke-wrap">
            <SectionHead num="04" label="איך זה עובד" />
            <h2 id="ke-how-title" className="ke-display ke-how-title" data-reveal>
              <Lines lines={['שלושה צעדים', 'אל המזרן']} />
            </h2>

            <ScrollRule className="ke-how-rule" />
            <ol className="ke-steps">
              {STEPS.map((s, n) => (
                <li key={s.title} className="ke-step" data-reveal="fade" style={i(n)}>
                  <span className="ke-step-num" dir="ltr" aria-hidden="true">
                    {n + 1}
                  </span>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </li>
              ))}
            </ol>

            <div className="ke-how-media ke-frame" data-reveal="frame">
              <Placeholder
                label="צילום מסך — ספריית השיעורים במחשב ובנייד"
                ratio="21/9"
                tone="sand"
                seed={3}
                parallax
                sizes="92vw"
                className="ke-how-ph"
              />
            </div>
          </div>
        </section>

        {/* ═════════ QUOTE ═════════ */}
        <section className="ke-sec ke-quote" aria-label="ציטוט">
          <div className="ke-wrap ke-quote-grid">
            <figure className="ke-quote-fig">
              <span className="ke-quote-mark" aria-hidden="true">
                ”
              </span>
              <blockquote>
                <ScrollWords lines={QUOTE_LINES} className="ke-quote-text" />
              </blockquote>
              <figcaption className="ke-quote-by">
                <Image src="/img/noa_about.jpg" alt="" width={56} height={56} className="ke-quote-avatar" />
                <span>
                  <strong>נועה גורלניק</strong>
                  <span>מורה לתנועה ונשימה</span>
                </span>
              </figcaption>
            </figure>
            <ScrollShift from="12%" to="-12%" className="ke-quote-media">
              <Placeholder label="תמונת אווירה — תנועה באור חלון" ratio="3/4" tone="wood" seed={4} sizes="28vw" />
            </ScrollShift>
          </div>
        </section>

        {/* ═════════ 05 · PRICING ═════════ */}
        <section id="pricing" className="ke-sec ke-pricing" aria-labelledby="ke-pricing-title">
          <div className="ke-wrap">
            <SectionHead num="05" label="מנויים" />
            <div className="ke-pricing-head">
              <h2 id="ke-pricing-title" className="ke-display" data-reveal>
                <Lines lines={['בחרי את', 'המנוי שלך']} />
              </h2>
              <p className="ke-lead" data-reveal="fade">
                גישה בלתי מוגבלת לכל השיעורים — ביטול בכל עת.
              </p>
            </div>

            <div className="ke-plans">
              {PLANS.map((plan, n) => (
                <article
                  key={plan.id}
                  className="ke-plan"
                  data-featured={plan.featured || undefined}
                  data-reveal="fade"
                  style={i(n)}
                  aria-labelledby={`ke-plan-${plan.id}`}
                >
                  <header className="ke-plan-head">
                    <h3 id={`ke-plan-${plan.id}`} className="ke-label">
                      {plan.label}
                    </h3>
                    {plan.badge && <span className="ke-badge">{plan.badge}</span>}
                  </header>
                  <p className="ke-price">
                    <span className="ke-price-num" dir="ltr">
                      <small>₪</small>
                      {plan.price}
                    </span>
                    <span className="ke-price-per">{plan.per}</span>
                  </p>
                  <ul className="ke-plan-list">
                    {plan.features.map((f) => (
                      <li key={f}>{f}</li>
                    ))}
                  </ul>
                  <Magnetic strength={0.18} className="ke-plan-cta">
                    <Link
                      href="/packages"
                      className={`ke-btn ke-btn--block ${plan.featured ? 'ke-btn--gold' : 'ke-btn--ghost'}`}
                    >
                      <span>{plan.cta}</span>
                      <Arrow />
                    </Link>
                  </Magnetic>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ═════════ 06 · FAQ ═════════ */}
        <section className="ke-sec ke-faq" aria-labelledby="ke-faq-title">
          <div className="ke-wrap ke-faq-grid">
            <div className="ke-faq-aside">
              <SectionHead num="06" label="שאלות ותשובות" />
              <h2 id="ke-faq-title" className="ke-h2" data-reveal>
                <Lines lines={['לפני', 'שמתחילות']} />
              </h2>
            </div>
            <div className="ke-faq-list">
              {FAQ.map((item) => (
                <details key={item.q} className="ke-qa" data-reveal="fade">
                  <summary>
                    <span>{item.q}</span>
                    <i aria-hidden="true" />
                  </summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ═════════ FINAL CTA ═════════ */}
        <section className="ke-final" aria-labelledby="ke-final-title">
          <span className="ke-stick ke-final-stick" aria-hidden="true" />
          <div className="ke-wrap ke-final-in">
            <p className="ke-label ke-label--dark" data-reveal="fade">
              המזרן מחכה
            </p>
            <h2 id="ke-final-title" className="ke-final-title" data-reveal>
              <Lines lines={['להתאהב', 'בעצמך מחדש']} />
            </h2>
            <div className="ke-final-cta" data-reveal="fade" style={i(2)}>
              <Magnetic>
                <Link href="/register" className="ke-btn ke-btn--gold ke-btn--lg">
                  <span>התחילי מסע</span>
                  <Arrow />
                </Link>
              </Magnetic>
              <p>
                <span dir="ltr">₪99</span> לחודש או <span dir="ltr">₪990</span> לשנה · ביטול בכל עת
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* ═════════ FOOTER ═════════ */}
      <footer className="ke-footer">
        <div className="ke-wrap ke-footer-in">
          <div className="ke-footer-brand">
            <Link href="/lab/a" className="ke-wordmark ke-wordmark--dark">
              <Mark />
              <span>נועה גורלניק</span>
            </Link>
            <p>תנועה, נשימה ותודעה. ספריית שיעורים אונליין, לתרגול בכל מקום.</p>
          </div>
          <nav className="ke-footer-nav" aria-label="קישורי תחתית">
            <ul>
              <li className="ke-label ke-label--dark">הסטודיו</li>
              <li>
                <Link href="/videos">שיעורים</Link>
              </li>
              <li>
                <a href="#method">השיטה</a>
              </li>
              <li>
                <Link href="/packages">מנויים</Link>
              </li>
            </ul>
            <ul>
              <li className="ke-label ke-label--dark">חשבון</li>
              <li>
                <Link href="/login">כניסה</Link>
              </li>
              <li>
                <Link href="/register">הרשמה</Link>
              </li>
            </ul>
            <ul>
              <li className="ke-label ke-label--dark">מידע</li>
              <li>
                <Link href="/terms">תנאי שימוש</Link>
              </li>
              <li>
                <Link href="/privacy">פרטיות</Link>
              </li>
            </ul>
          </nav>
        </div>
        <p className="ke-footer-giant" aria-hidden="true">
          נועה גורלניק
        </p>
        <div className="ke-wrap ke-footer-base">
          <p>
            © <span dir="ltr">2026</span> נועה גורלניק. כל הזכויות שמורות.
          </p>
          <p dir="ltr" lang="en">
            Contrology · Flystick · Movement · Breath
          </p>
        </div>
      </footer>
    </MotionRoot>
  )
}
