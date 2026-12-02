import Image from 'next/image'
import Link from 'next/link'
import BreathLine from './components/BreathLine'
import Header from './components/Header'
import Placeholder from './components/Placeholder'
import RevealController from './components/RevealController'
import { Arrow, Blob, Check, Curve, LogoMark, PillarGlyph, PlayDot, Rings } from './components/Shapes'
import { CATEGORIES, DISCIPLINES, FAQ, PILLARS, PLANS, STEPS } from './data'

const delay = (s: number) => ({ '--d': `${s}s` }) as React.CSSProperties

export default function LabBPage() {
  return (
    <>
      <a href="#main" className="b-skip">
        דילוג לתוכן
      </a>
      <span className="b-grain" aria-hidden="true" />
      <Header />
      <RevealController />

      <main id="main" className="b-main">
        <BreathLine />

        {/* ───────────── HERO ───────────── */}
        <section id="top" className="b-hero" aria-labelledby="b-hero-title">
          <div className="b-layer b-hero-layer">
            <Blob className="b-blob--clay b-hero-blob1" />
            <Blob className="b-blob--sand b-hero-blob2" />
            <Blob className="b-blob--sage b-hero-blob3" />

            <div className="b-wrap b-hero-grid">
              <div className="b-hero-copy">
                <p className="b-eyebrow b-rise" style={delay(0.05)}>
                  נועה גורלניק · מורה לתנועה ונשימה
                </p>
                <h1 id="b-hero-title" className="b-h1 b-rise" style={delay(0.15)}>
                  תנועה
                  <br />
                  היא <span className="b-accent">שפה.</span>
                </h1>
                <p className="b-hero-lead b-rise" style={delay(0.3)}>
                  גופנו הוא בית מקדש —
                  <br />
                  מרחב בטוח לגלות, לחקור, להתעורר.
                </p>
                <p className="b-hero-sub b-rise" style={delay(0.4)}>
                  ספריית שיעורי וידאו בפילאטיס, פלייסטיק ונשימה — לתרגל מתי ואיפה שנכון לך.
                </p>
                <div className="b-cta-row b-rise" style={delay(0.5)}>
                  <Link href="/register" className="b-btn">
                    התחילי מסע
                    <Arrow />
                  </Link>
                  <Link href="/videos" className="b-btn b-btn--ghost">
                    לספריית השיעורים
                  </Link>
                </div>
                <p className="b-hero-note b-rise" style={delay(0.6)}>
                  ₪99 לחודש · ביטול בכל עת
                </p>
              </div>

              <div className="b-hero-visual b-rise" style={delay(0.25)}>
                <span className="b-hero-halo" aria-hidden="true" />
                <div className="b-hero-frame">
                  <Placeholder
                    label="תמונת פתיחה — נועה עם המקל"
                    ratio="2/3"
                    shape="arch"
                    tone="sand"
                    src="/img/noa_guralnik_main.jpg"
                    alt="נועה גורלניק בתרגול פלייסטיק עם מקל עץ, באור טבעי"
                    sizes="(max-width: 900px) 72vw, 430px"
                    priority
                    objectPosition="50% 40%"
                  />
                </div>

                <div className="b-orb" role="img" aria-label="מחוון נשימה איטי: שאיפה ונשיפה">
                  <span className="b-orb-ring" aria-hidden="true" />
                  <span className="b-orb-ring b-orb-ring--2" aria-hidden="true" />
                  <span className="b-orb-core" aria-hidden="true" />
                  <span className="b-orb-label b-orb-label--in" aria-hidden="true">
                    שאיפה
                  </span>
                  <span className="b-orb-label b-orb-label--out" aria-hidden="true">
                    נשיפה
                  </span>
                </div>

                <p className="b-float-chip">
                  <PlayDot />
                  סרטונים חדשים כל שבוע
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ───────────── DISCIPLINES STRIP ───────────── */}
        <div className="b-layer b-marquee">
          <div className="b-marquee-track">
            {[0, 1].map((copy) => (
              <ul key={copy} aria-hidden={copy === 1 || undefined}>
                {DISCIPLINES.map((d) => (
                  <li key={d}>
                    <span>{d}</span>
                    <LogoMark size={20} />
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>

        {/* ───────────── ABOUT ───────────── */}
        <section id="about" className="b-about" aria-labelledby="b-about-title">
          <div className="b-layer">
            <div className="b-wrap b-about-grid">
              <div className="b-about-media" data-reveal="soft">
                <Blob className="b-blob--sand b-about-blob" />
                <Placeholder label="תמונת נועה — דיוקן" ratio="4/5" shape="pill" tone="clay" />
                <div className="b-about-small">
                  <Placeholder label="נועה בתנועה" ratio="1/1" shape="circle" tone="sage" sizes="200px" />
                </div>
              </div>

              <div className="b-about-copy">
                <p className="b-eyebrow" data-reveal>
                  קצת עלי
                </p>
                <h2 id="b-about-title" className="b-h2" data-reveal style={delay(0.08)}>
                  נעים להכיר
                </h2>
                <p className="b-lead" data-reveal style={delay(0.16)}>
                  אמא לשניים, בת 34, חיה את עולם התנועה מגיל 4.
                </p>
                <p className="b-body" data-reveal style={delay(0.22)}>
                  מ-2015 נכנסתי להדריך אינספור אנשים ולטפל ממקום של הקשבה, הנאה ולא מאבק — ליצור חיבור של הרמוניה, אהבה
                  וריפוי. יציאה לחקירה וגילויים, לשחרר את האוטומט שאנחנו חיים בו.
                </p>
                <dl className="b-facts" data-reveal style={delay(0.3)}>
                  <div>
                    <dt>מגיל 4</dt>
                    <dd>בעולם התנועה</dd>
                  </div>
                  <div>
                    <dt>2015</dt>
                    <dd>מדריכה ומטפלת מאז</dd>
                  </div>
                  <div>
                    <dt>הקשבה</dt>
                    <dd>הנאה, לא מאבק</dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        </section>

        {/* ───────────── METHOD ───────────── */}
        <section id="method" className="b-method" aria-labelledby="b-method-title">
          <Curve fill="var(--b-cream)" variant={1} />
          <div className="b-layer">
            <Blob className="b-blob--clay b-method-blob" />
            <div className="b-wrap">
              <header className="b-sec-head b-sec-head--center">
                <p className="b-eyebrow" data-reveal>
                  השיטה
                </p>
                <h2 id="b-method-title" className="b-h2" data-reveal style={delay(0.08)}>
                  ארבעה עוגנים, גוף אחד
                </h2>
                <p className="b-body" data-reveal style={delay(0.16)}>
                  כל שיעור נשען על אותם יסודות — ומזמין אותך לתרגל ממקום של הקשבה והנאה, לא מאבק.
                </p>
              </header>

              <ol className="b-pillars">
                {PILLARS.map((p, i) => (
                  <li key={p.title} data-reveal style={delay(0.08 * i)}>
                    <article className="b-pillar">
                      <span className="b-pillar-icon">
                        <PillarGlyph name={p.icon} />
                      </span>
                      <div className="b-pillar-text">
                        <p className="b-pillar-latin" lang="en">
                          0{i + 1} — {p.latin}
                        </p>
                        <h3>{p.title}</h3>
                        <p>{p.text}</p>
                      </div>
                    </article>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* ───────────── LIBRARY ───────────── */}
        <section id="library" className="b-library" aria-labelledby="b-library-title">
          <Curve fill="var(--b-paper)" variant={2} />
          <div className="b-layer">
            <div className="b-wrap">
              <header className="b-sec-head b-sec-head--split">
                <div>
                  <p className="b-eyebrow" data-reveal>
                    ספריית השיעורים
                  </p>
                  <h2 id="b-library-title" className="b-h2" data-reveal style={delay(0.08)}>
                    מה הגוף מבקש היום?
                  </h2>
                </div>
                <Link href="/videos" className="b-link" data-reveal style={delay(0.16)}>
                  לכל השיעורים
                  <Arrow />
                </Link>
              </header>

              <ul className="b-bento">
                {CATEGORIES.map((c, i) => (
                  <li key={c.title} className={`b-bento-${c.area}`} data-reveal style={delay(0.06 * i)}>
                    <Link href="/videos" className={`b-cat b-cat--${c.layout} b-cat--${c.tone}`}>
                      {c.layout === 'tile' ? (
                        <span className="b-cat-shape" aria-hidden="true" />
                      ) : (
                        <span className="b-cat-media">
                          <Placeholder
                            label={c.image}
                            ratio={c.ratio}
                            tone={c.tone}
                            shape="flat"
                            cover
                            sizes="(max-width: 1024px) 90vw, 560px"
                          />
                        </span>
                      )}
                      <span className="b-cat-body">
                        <span className="b-cat-title">{c.title}</span>
                        <span className="b-cat-text">{c.text}</span>
                        {c.chips && (
                          <span className="b-cat-chips">
                            {c.chips.map((chip) => (
                              <span key={chip}>{chip}</span>
                            ))}
                          </span>
                        )}
                        <span className="b-cat-meta">
                          <span>{c.count} שיעורים</span>
                          <span className="b-cat-go" aria-hidden="true">
                            <Arrow />
                          </span>
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* ───────────── HOW IT WORKS ───────────── */}
        <section id="how" className="b-how" aria-labelledby="b-how-title">
          <Curve fill="var(--b-cream)" variant={3} />
          <div className="b-layer">
            <div className="b-wrap">
              <header className="b-sec-head b-sec-head--center">
                <p className="b-eyebrow" data-reveal>
                  איך זה עובד
                </p>
                <h2 id="b-how-title" className="b-h2" data-reveal style={delay(0.08)}>
                  שלוש נשימות, ואת על המזרן
                </h2>
              </header>

              <div className="b-steps-wrap">
                <svg className="b-steps-wave" viewBox="0 0 1000 120" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M40 60C200 -10 320 130 500 60S800 -10 960 60" />
                </svg>
                <ol className="b-steps">
                  {STEPS.map((s, i) => (
                    <li key={s.title} data-reveal style={delay(0.12 * i)}>
                      <span className={`b-step-num b-step-num--${i + 1}`} aria-hidden="true">
                        <span>{i + 1}</span>
                      </span>
                      <h3>{s.title}</h3>
                      <p>{s.text}</p>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </section>

        {/* ───────────── QUOTE ───────────── */}
        <section className="b-quote" aria-label="ציטוט מנועה">
          <Curve fill="var(--b-sage-soft)" variant={2} />
          <div className="b-layer">
            <Rings className="b-quote-rings" />
            <div className="b-wrap b-quote-inner">
              <figure>
                <blockquote data-reveal>
                  <p>
                    &ldquo;מזמינה אתכם להתאהב בעצמכם מחדש — מרחב בטוח להיות בנוכחות, ולגלות תוך המסע המטורף התעוררות
                    חדשה.&rdquo;
                  </p>
                </blockquote>
                <figcaption data-reveal style={delay(0.15)}>
                  <span className="b-quote-avatar">
                    <Image src="/img/noa_about.jpg" alt="" width={56} height={56} />
                  </span>
                  <span>
                    <strong>נועה גורלניק</strong>
                    <span>מורה לתנועה ונשימה</span>
                  </span>
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        {/* ───────────── PRICING ───────────── */}
        <section id="pricing" className="b-pricing" aria-labelledby="b-pricing-title">
          <Curve fill="var(--b-espresso)" variant={1} />
          <div className="b-layer">
            <Blob className="b-blob--sand b-pricing-blob" />
            <div className="b-wrap">
              <header className="b-sec-head b-sec-head--center">
                <p className="b-eyebrow" data-reveal>
                  הצטרפי
                </p>
                <h2 id="b-pricing-title" className="b-h2" data-reveal style={delay(0.08)}>
                  בחרי את המנוי שלך
                </h2>
                <p className="b-body" data-reveal style={delay(0.16)}>
                  גישה בלתי מוגבלת לכל השיעורים — ביטול בכל עת.
                </p>
              </header>

              <div className="b-plans">
                <article className="b-plan" data-reveal aria-labelledby="b-plan-m">
                  <h3 id="b-plan-m" className="b-plan-name">
                    {PLANS.monthly.name}
                  </h3>
                  <p className="b-plan-price">
                    <span className="b-plan-amount" dir="ltr">
                      <span className="b-plan-cur">₪</span>
                      {PLANS.monthly.price}
                    </span>
                  </p>
                  <p className="b-plan-note">{PLANS.monthly.note}</p>
                  <ul className="b-plan-list">
                    {PLANS.monthly.features.map((f) => (
                      <li key={f}>
                        <Check />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <Link href="/packages" className="b-btn b-btn--ghost b-btn--block">
                    {PLANS.monthly.cta}
                  </Link>
                </article>

                <article className="b-plan b-plan--featured" data-reveal style={delay(0.12)} aria-labelledby="b-plan-y">
                  <span className="b-plan-glow" aria-hidden="true" />
                  <div className="b-plan-top">
                    <h3 id="b-plan-y" className="b-plan-name">
                      {PLANS.yearly.name}
                    </h3>
                    <span className="b-badge">{PLANS.yearly.badge}</span>
                  </div>
                  <p className="b-plan-price">
                    <span className="b-plan-amount" dir="ltr">
                      <span className="b-plan-cur">₪</span>
                      {PLANS.yearly.price}
                    </span>
                    <s>
                      <span className="b-sr">במקום </span>
                      {PLANS.yearly.was}
                    </s>
                  </p>
                  <p className="b-plan-note">{PLANS.yearly.note}</p>
                  <ul className="b-plan-list">
                    {PLANS.yearly.features.map((f) => (
                      <li key={f}>
                        <Check />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <Link href="/packages" className="b-btn b-btn--light b-btn--block">
                    {PLANS.yearly.cta}
                    <Arrow />
                  </Link>
                </article>
              </div>
            </div>
          </div>
        </section>

        {/* ───────────── FAQ + FINAL CTA ───────────── */}
        <section id="faq" className="b-faq" aria-labelledby="b-faq-title">
          <Curve fill="var(--b-cream)" variant={3} />
          <div className="b-layer">
            <div className="b-wrap b-faq-grid">
              <header className="b-sec-head">
                <p className="b-eyebrow" data-reveal>
                  שאלות נפוצות
                </p>
                <h2 id="b-faq-title" className="b-h2" data-reveal style={delay(0.08)}>
                  לפני שמתחילות
                </h2>
                <p className="b-body" data-reveal style={delay(0.16)}>
                  תשובות קצרות לשאלות שחוזרות הכי הרבה.
                </p>
              </header>

              <div className="b-faq-list">
                {FAQ.map((item, i) => (
                  <details key={item.q} name="b-faq" data-reveal style={delay(0.05 * i)} open={i === 0}>
                    <summary>
                      <span>{item.q}</span>
                      <span className="b-faq-plus" aria-hidden="true" />
                    </summary>
                    <p>{item.a}</p>
                  </details>
                ))}
              </div>
            </div>

            <div className="b-wrap">
              <div className="b-final" data-reveal="soft">
                <Rings className="b-final-rings" />
                <div className="b-final-copy">
                  <p className="b-eyebrow">מוכנה?</p>
                  <h2 className="b-h2">
                    קחי נשימה.
                    <br />
                    מתחילות.
                  </h2>
                  <p className="b-body">כל הספרייה פתוחה בפנייך מהרגע הראשון — ₪99 לחודש, ביטול בכל עת.</p>
                  <div className="b-cta-row">
                    <Link href="/register" className="b-btn">
                      התחילי מסע
                      <Arrow />
                    </Link>
                    <Link href="/packages" className="b-btn b-btn--ghost">
                      לכל המנויים
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ───────────── FOOTER ───────────── */}
      <footer className="b-footer">
        <Curve fill="var(--b-paper)" variant={2} />
        <div className="b-wrap b-footer-grid">
          <div className="b-footer-brand">
            <p className="b-footer-word">
              <LogoMark size={34} />
              נועה גורלניק
            </p>
            <p>תנועה היא שפה. שיעורי וידאו בפילאטיס, פלייסטיק, נשימה ותנועה — לתרגל בכל מקום.</p>
          </div>

          <nav aria-label="ניווט תחתון" className="b-footer-nav">
            <div>
              <p className="b-footer-h">הסטודיו</p>
              <Link href="#library">שיעורים</Link>
              <Link href="#method">השיטה</Link>
              <Link href="#pricing">מנויים</Link>
              <Link href="#faq">שאלות נפוצות</Link>
            </div>
            <div>
              <p className="b-footer-h">החשבון שלך</p>
              <Link href="/login">כניסה</Link>
              <Link href="/register">הרשמה</Link>
              <Link href="/videos">ספריית השיעורים</Link>
            </div>
            <div>
              <p className="b-footer-h">מידע</p>
              <Link href="/terms">תקנון</Link>
              <Link href="/privacy">פרטיות</Link>
            </div>
          </nav>
        </div>
        <div className="b-wrap b-footer-base">
          <p>© 2026 נועה גורלניק. כל הזכויות שמורות.</p>
          <p className="b-footer-breath">
            <span aria-hidden="true" />
            נושמות. נעות. חוזרות הביתה.
          </p>
        </div>
      </footer>
    </>
  )
}
