import Image from 'next/image'
import type { CSSProperties } from 'react'
import { ContactForm } from '@/components/home/ContactForm'
import { FinalCta, HeroCta } from '@/components/home/HomeCta'
import { HomeLibrary, type HomeFolder } from '@/components/home/HomeLibrary'
import {
  ButtonLink,
  Chip,
  CountUp,
  Lines,
  Magnetic,
  Placeholder,
  Reveal,
  ScrollRule,
  ScrollShift,
  ScrollWords,
  SectionHead,
  SmoothScroll,
} from '@/components/site'
import { LogoWindow } from '@/components/home/LogoWindow'
import { StructuredData } from '@/components/site/StructuredData'
import { BRAND, CONTACT, LEGAL } from '@/config/site'
import {
  ABOUT,
  CONTACT_SECTION,
  DISCIPLINES,
  FAQ,
  FINAL,
  HERO,
  HOW,
  METHOD,
  PRICING,
  QUOTE,
  STUDIO_SECTION,
} from '@/content/home'
import { resolveFolderCover } from '@/lib/folder-covers'
import { FOLDERS_REVALIDATE_SECONDS, getLibrary, getTopLevelFoldersSafe } from '@/lib/folders'
import './home.css'

// Folder list (Vimeo + folder_settings) is refreshed at most every 5 minutes.
export const revalidate = 300

const i = (n: number) => ({ '--i': n }) as CSSProperties

async function loadFolders(): Promise<HomeFolder[] | null> {
  // The full library first: it knows each folder's lessons, so a folder without
  // an admin image can show a still from its own lessons (see folder-covers.ts).
  const library = await getLibrary()
  if (library && library.folders.length > 0) {
    // The generated "lessons outside every folder" entry is for the library only, not a homepage card.
    return library.folders
      .filter((f) => !f.isLoose)
      .map((f) => ({
      name: f.name,
      href: f.href,
      subtitle: f.subtitle,
      imageUrl: f.cover?.src ?? null,
      imagePosition: f.cover?.position,
      preview: f.preview ? { videoId: f.preview.videoId, start: f.preview.start, aspect: f.preview.aspect } : null,
      topics: f.subfolders.map((s) => s.name),
      lessonCount: f.lessons.length || f.totalVideoCount,
    }))
  }
  // Lessons unavailable: folders only, with the curated covers.
  const folders = await getTopLevelFoldersSafe({ revalidate: FOLDERS_REVALIDATE_SECONDS, includeHidden: false })
  if (!folders || folders.length === 0) return null
  return folders.map((f) => ({
    name: f.name,
    href: `/videos/${encodeURIComponent(f.name)}`,
    subtitle: f.subtitle,
    imageUrl: resolveFolderCover(f.name, f.image_url)?.src ?? null,
    imagePosition: resolveFolderCover(f.name, f.image_url)?.position,
    preview: null,
    topics: f.subfolderNames,
    lessonCount: f.totalVideoCount,
  }))
}

export default async function HomePage() {
  const folders = await loadFolders()

  return (
    <main id="main" data-header-overlay>
      <StructuredData about={`${ABOUT.lead} ${ABOUT.body} ${ABOUT.more}`} image={HERO.photo.src} />
      <SmoothScroll />

      {/* ═════════ HERO ═════════ */}
      <section className="home-hero" aria-labelledby="home-hero-title">
        <span className="home-hero-light" aria-hidden="true" />
        <div className="home-hero-meta">
          <p className="type-label">{HERO.metaStart}</p>
          <p className="type-label home-hero-meta-end">{HERO.metaEnd}</p>
        </div>

        <h1 id="home-hero-title" className="home-hero-title">
          <span className="ng-line">
            <span className="ng-line-inner" style={i(0)}>
              {HERO.titleLines[0]}
            </span>
          </span>
          <span className="ng-line home-hero-title-2">
            <span className="ng-line-inner" style={i(1)}>
              {HERO.titleLines[1]}
            </span>
          </span>
        </h1>

        <div className="home-hero-photo">
          <LogoWindow src={HERO.photo.src} alt={HERO.photo.alt} words={BRAND.ringWords} />
        </div>

        <span className="ng-stick home-hero-stick" aria-hidden="true" />

        <div className="home-hero-foot">
          <p className="home-hero-poem">
            <Lines start={3} lines={HERO.poem} />
          </p>
          <HeroCta />
        </div>
      </section>

      {/* ═════════ MARQUEE ═════════ */}
      <div className="home-marquee">
        <p className="sr-only">{DISCIPLINES.join(', ')}</p>
        <div className="home-marquee-track" aria-hidden="true">
          {[0, 1].map((copy) => (
            <ul key={copy}>
              {DISCIPLINES.map((d, n) => (
                <li key={d} data-alt={n % 2 === 1 || undefined}>
                  <span>{d}</span>
                  <i />
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>

      {/* ═════════ 01 · ABOUT ═════════ */}
      <section id="about" className="ng-section home-about" aria-labelledby="home-about-title">
        <div className="ng-wrap">
          <SectionHead num={ABOUT.num} label={ABOUT.label} />
          <div className="home-about-grid">
            <div className="home-about-text">
              <Reveal as="h2" kind="lines" id="home-about-title" className="type-display">
                <Lines lines={ABOUT.titleLines} />
              </Reveal>
              <Reveal as="p" className="type-lead">
                {ABOUT.lead}
              </Reveal>
              <Reveal as="p" className="type-body" delay={1}>
                {ABOUT.body}
              </Reveal>
              <Reveal as="p" className="type-body" delay={1}>
                {ABOUT.more}
              </Reveal>
              <Reveal as="dl" className="home-facts" delay={2}>
                {ABOUT.facts.map((fact) => (
                  <div key={fact.label}>
                    <dt>{fact.label}</dt>
                    <dd dir="ltr">
                      {/^\d+$/.test(fact.value) ? (
                        <CountUp value={Number(fact.value)} from={Number(fact.value) > 1900 ? Number(fact.value) - 30 : 0} />
                      ) : (
                        fact.value
                      )}
                    </dd>
                  </div>
                ))}
              </Reveal>
            </div>

            <div className="home-about-media">
              <Reveal kind="frame">
                <Placeholder
                  label={ABOUT.photos.portrait.label}
                  src={ABOUT.photos.portrait.src}
                  alt={ABOUT.photos.portrait.alt}
                  objectPosition={ABOUT.photos.portrait.position}
                  ratio="4/5"
                  tone="sand"
                  seed={0}
                  parallax
                  sizes="(max-width: 1023px) 80vw, 36vw"
                />
              </Reveal>
              <ScrollShift from="18%" to="-18%" className="home-about-detail">
                <Placeholder
                  label={ABOUT.photos.detail.label}
                  src={ABOUT.photos.detail.src}
                  alt={ABOUT.photos.detail.alt}
                  objectPosition={ABOUT.photos.detail.position}
                  ratio="1/1"
                  tone="wood"
                  seed={2}
                  sizes="(max-width: 1023px) 38vw, 16vw"
                />
              </ScrollShift>
            </div>
          </div>
        </div>
      </section>

      {/* ═════════ 02 · METHOD ═════════ */}
      <section id="method" className="ng-section home-method" data-tone="paper" aria-labelledby="home-method-title">
        <div className="ng-wrap home-method-grid">
          <div className="home-method-aside">
            <SectionHead num={METHOD.num} label={METHOD.label} lines={METHOD.titleLines} id="home-method-title" />
            <Reveal as="p" className="type-body">
              {METHOD.body}
            </Reveal>
            <Reveal kind="frame" className="home-method-media">
              <Placeholder
                label={METHOD.photo.label}
                src={METHOD.photo.src}
                alt={METHOD.photo.alt}
                objectPosition={METHOD.photo.position}
                ratio="3/2"
                tone="linen"
                seed={5}
                parallax
                sizes="(max-width: 1023px) 90vw, 34vw"
              />
            </Reveal>
          </div>

          <ol className="home-pillars">
            {METHOD.pillars.map((p, n) => (
              <Reveal as="li" key={p.name} className="home-pillar">
                <span className="home-pillar-num" dir="ltr">
                  0{n + 1}
                </span>
                <div className="home-pillar-main">
                  <h3>
                    {p.name}
                    <span className="type-latin" dir="ltr" lang="en">
                      {p.latin}
                    </span>
                  </h3>
                  <p>{p.text}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* ═════════ 03 · LIBRARY — real top-level folders ═════════ */}
      <HomeLibrary folders={folders} />

      {/* ═════════ 04 · HOW IT WORKS ═════════ */}
      <section className="ng-section home-how" aria-labelledby="home-how-title">
        <div className="ng-wrap">
          <SectionHead num={HOW.num} label={HOW.label} />
          <Reveal as="h2" kind="lines" id="home-how-title" className="type-display home-how-title">
            <Lines lines={HOW.titleLines} />
          </Reveal>

          <ScrollRule />
          <ol className="home-steps">
            {HOW.steps.map((s, n) => (
              <Reveal as="li" key={s.title} className="home-step" delay={n}>
                <span className="home-step-num" dir="ltr" aria-hidden="true">
                  {n + 1}
                </span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </Reveal>
            ))}
          </ol>

          {/* The library on a laptop and a phone. The screens show lesson stills
              for now (HOW.screens) — swap `src` there when real screenshots exist. */}
          <Reveal className="home-how-media">
            <div className="home-device home-device--desk">
              <span className="home-device-bar" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <Placeholder
                label={HOW.screens.desk.label}
                src={HOW.screens.desk.src}
                alt={HOW.screens.desk.alt}
                objectPosition={HOW.screens.desk.position}
                ratio="16/9"
                tone="sand"
                seed={3}
                parallax
                sizes="(max-width: 1023px) 92vw, 70vw"
              />
              <span className="home-device-player" aria-hidden="true">
                <span className="home-device-play" />
                <span className="home-device-track">
                  <i />
                </span>
              </span>
            </div>
            <ScrollShift from="14%" to="-14%" className="home-device-phone" innerClassName="home-device home-device--phone">
              <Placeholder
                label={HOW.screens.phone.label}
                src={HOW.screens.phone.src}
                alt={HOW.screens.phone.alt}
                objectPosition={HOW.screens.phone.position}
                ratio="9/18"
                tone="ink"
                seed={1}
                bare
                sizes="(max-width: 1023px) 28vw, 15rem"
              />
              <span className="home-device-player" aria-hidden="true">
                <span className="home-device-play" />
                <span className="home-device-track">
                  <i />
                </span>
              </span>
            </ScrollShift>
          </Reveal>
        </div>
      </section>

      {/* ═════════ QUOTE ═════════ */}
      <section className="ng-section home-quote" aria-label="ציטוט">
        <div className="ng-wrap home-quote-grid">
          <figure className="home-quote-fig">
            <span className="home-quote-mark" aria-hidden="true">
              <i />
              <i />
            </span>
            <blockquote>
              <ScrollWords lines={QUOTE.lines} className="home-quote-text" lineClassName="home-qline" />
            </blockquote>
            <figcaption className="home-quote-by">
              <Image src={QUOTE.avatar} alt="" width={56} height={56} className="home-quote-avatar" />
              <span>
                <strong>{QUOTE.name}</strong>
                <span>{QUOTE.role}</span>
              </span>
            </figcaption>
          </figure>
          <ScrollShift from="12%" to="-12%" className="home-quote-media">
            <Placeholder
              label={QUOTE.photo.label}
              src={QUOTE.photo.src}
              alt={QUOTE.photo.alt}
              objectPosition={QUOTE.photo.position}
              ratio="3/4"
              tone="wood"
              seed={4}
              sizes="(max-width: 1023px) 52vw, 24vw"
            />
          </ScrollShift>
        </div>
      </section>

      {/* ═════════ 05 · PRICING ═════════ */}
      <section id="pricing" className="ng-section home-pricing" data-tone="paper" aria-labelledby="home-pricing-title">
        <div className="ng-wrap">
          <SectionHead num={PRICING.num} label={PRICING.label} />
          <div className="home-pricing-head">
            <Reveal as="h2" kind="lines" id="home-pricing-title" className="type-display">
              <Lines lines={PRICING.titleLines} />
            </Reveal>
            <Reveal as="p" className="type-lead">
              {PRICING.lead}
            </Reveal>
          </div>

          <div className="home-plans">
            {PRICING.plans.map((plan, n) => (
              <Reveal
                as="article"
                key={plan.id}
                className={`home-plan ${plan.featured ? 'on-dark' : ''}`}
                data-featured={plan.featured || undefined}
                delay={n}
                aria-labelledby={`home-plan-${plan.id}`}
              >
                <header className="home-plan-head">
                  <h3 id={`home-plan-${plan.id}`} className="type-label">
                    {plan.label}
                  </h3>
                  {plan.badge && <Chip tone="gold">{plan.badge}</Chip>}
                </header>
                <p className="home-price">
                  <span className="home-price-num" dir="ltr">
                    <small>₪</small>
                    {plan.price}
                  </span>
                  <span className="home-price-per">{plan.per}</span>
                </p>
                <ul className="home-plan-list">
                  {plan.features.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
                <Magnetic strength={0.18} className="home-plan-cta">
                  <ButtonLink
                    href="/packages"
                    variant={plan.featured ? 'primary' : 'secondary'}
                    tone={plan.featured ? 'dark' : 'light'}
                    block
                    arrow
                  >
                    {plan.cta}
                  </ButtonLink>
                </Magnetic>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═════════ 06 · FAQ ═════════ */}
      <section className="ng-section home-faq" aria-labelledby="home-faq-title">
        <div className="ng-wrap home-faq-grid">
          <div className="home-faq-aside">
            <SectionHead num={FAQ.num} label={FAQ.label} lines={FAQ.titleLines} id="home-faq-title" />
          </div>
          <div className="home-faq-list">
            {FAQ.items.map((item) => (
              <Reveal as="details" key={item.q} className="home-qa">
                <summary>
                  <span>{item.q}</span>
                  <i aria-hidden="true" />
                </summary>
                <p>{item.a}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═════════ FACE TO FACE — private and group lessons, arranged with her by WhatsApp or phone ═════════ */}
      <section id="studio" className="ng-section home-studio" data-size="compact" data-rule aria-labelledby="home-studio-title">
        <div className="ng-wrap home-studio-grid">
          <div className="home-studio-text">
            <SectionHead label={STUDIO_SECTION.label} title={STUDIO_SECTION.title} id="home-studio-title" />
            <Reveal as="p" className="type-lead">
              {STUDIO_SECTION.body}
            </Reveal>
          </div>
          <Reveal className="home-studio-side" delay={1}>
            {LEGAL.phone && (
              <a className="home-studio-phone" href={`tel:${LEGAL.phone.replace(/\D/g, '')}`} dir="ltr">
                {LEGAL.phone}
              </a>
            )}
            <div className="home-studio-actions">
              {CONTACT.whatsapp && (
                <ButtonLink
                  href={`https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(STUDIO_SECTION.whatsappText)}`}
                  arrow
                >
                  {STUDIO_SECTION.whatsappCta}
                </ButtonLink>
              )}
              {LEGAL.phone && (
                <ButtonLink href={`tel:${LEGAL.phone.replace(/\D/g, '')}`} variant="secondary">
                  {STUDIO_SECTION.callCta}
                </ButtonLink>
              )}
            </div>
            <p className="home-studio-note">{STUDIO_SECTION.note}</p>
          </Reveal>
        </div>
      </section>

      {/* ═════════ 07 · CONTACT ═════════ */}
      <section id="contact" className="ng-section home-contact" data-tone="paper" aria-labelledby="home-contact-title">
        <div className="ng-wrap home-contact-grid">
          <div className="home-contact-aside">
            <SectionHead
              num={CONTACT_SECTION.num}
              label={CONTACT_SECTION.label}
              lines={CONTACT_SECTION.titleLines}
              id="home-contact-title"
            />
            <Reveal as="p" className="type-lead">
              {CONTACT_SECTION.lead}
            </Reveal>
          </div>
          <Reveal className="home-contact-main">
            <ContactForm />
          </Reveal>
        </div>
      </section>

      {/* ═════════ FINAL CTA ═════════ */}
      <section className="home-final on-dark" aria-labelledby="home-final-title">
        <span className="ng-stick home-final-stick" aria-hidden="true" />
        <div className="ng-wrap home-final-in">
          <Reveal as="p" className="type-label">
            {FINAL.label}
          </Reveal>
          <Reveal as="h2" kind="lines" id="home-final-title" className="home-final-title">
            <Lines lines={FINAL.titleLines} />
          </Reveal>
          <Reveal className="home-final-cta" delay={2}>
            <FinalCta />
          </Reveal>
        </div>
      </section>
    </main>
  )
}
