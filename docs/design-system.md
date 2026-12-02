# Design system — "Kinetic Editorial"

Handbook for restyling the remaining pages (library/player, auth/pricing/profile, admin).
Everything you need is in `src/components/site` + the tokens in `src/app/globals.css`.
Live reference with every component: **`/styleguide`** (`src/app/styleguide/page.tsx`) — development only (`npm run dev`); a production build answers 404 there.
Worked example: the homepage (`src/app/page.tsx`, `src/app/home.css`, `src/content/home.ts`).

The look in one line: warm cream paper with a fine grain, near-black ink, huge **thin sans** headings
(Assistant 200), hairlines instead of boxes, **sharp corners, no shadows**, one thin gold diagonal
("the stick") as the accent.

## 1. Tokens

Defined once in `@theme` (`globals.css`). Each is a CSS variable **and** a Tailwind utility.

| Token | Value | Utilities | Use |
|---|---|---|---|
| `--color-cream` | `#faf7f1` | `bg-cream` | page background (default) |
| `--color-paper` | `#f1ebdf` | `bg-paper` | alternate section background |
| `--color-chalk` | `#fdfcfa` | `bg-chalk` `text-chalk` | inputs, raised panels, text on ink buttons |
| `--color-ink` | `#1a1410` | `text-ink` `bg-ink` `border-ink` | headings, text, dark sections, strong 1px frames |
| `--color-ink-soft` | `#4a3f33` | `text-ink-soft` | body copy |
| `--color-muted` | `#6f6355` | `text-muted` | labels, captions, meta (AA on cream/paper/chalk) |
| `--color-wood` | `#80612f` | `text-wood` | **accent text**: numbers, latin tags, small icons |
| `--color-gold` | `#c9a871` | `bg-gold` `border-gold` | **graphics only** (see rules) |
| `--color-line` | `#ddd3c3` | `border-line` `bg-line` | hairlines on light |
| `--color-on-dark` / `-muted` | `#f5efe6` / `#c9bfb0` | `text-on-dark` `text-on-dark-muted` | text on ink |
| `--color-line-dark` | 18% on-dark | `border-line-dark` | hairlines on ink |
| `--color-danger` / `--color-success` | `#a3352a` / `#3e5840` | `text-danger` `text-success` | form errors / confirmations |
| `--font-display` | Assistant | `font-display` | headings, prices, big numerals |
| `--font-sans` | Assistant | `font-sans` (body default) | text and UI |
| `--weight-display` | `200` | `font-weight: var(--weight-display)` | `type-display/h1/h2`, hero, prices, big numerals |
| `--weight-heading` | `300` | — | `type-h3/h4/lead`, card titles, FAQ questions |
| `--weight-body` / `--weight-label` / `--weight-strong` | `400` / `500` / `600` | — | text · labels and buttons · emphasis (`<strong>`, `.type-em`) |
| `--tracking-display` / `--tracking-heading` | `-0.035em` / `-0.02em` | — | letter-spacing of big / mid headings |
| `--spacing-gutter` | `clamp(1.25rem,4.5vw,4.5rem)` | `px-gutter` `gap-gutter` | page side padding |
| `--spacing-section` | `clamp(5rem,11vw,11rem)` | `py-section` | vertical rhythm between sections |
| `--spacing-header` | `4.5rem` | `h-header` `top-header` | fixed header height |
| `--container-site/content/narrow` | `104 / 72 / 40rem` | `max-w-site` `max-w-content` `max-w-narrow` | container widths |
| `--ease-editorial` | `cubic-bezier(.2,.7,.1,1)` | `ease-editorial` | every transition |

Type scale — plain classes (any Tailwind utility on the same element overrides them):
`type-display` (hero-size) · `type-h1` (page title) · `type-h2` (section) · `type-h3` · `type-h4` (card title) ·
`type-lead` (thin intro sentence) · `type-body` · `type-label` (small spaced label) · `type-latin` (uppercase latin tag, wood) ·
`type-em` (one word at 600 inside thin type) · `type-num` (tabular lining figures for prices, counters, timers).

**One family, five weights.** Display and text are both Assistant (variable, loaded in `src/app/layout.tsx`); the two font
tokens stay separate so a different display face can be dropped in later. Weights are decided **only** by the `--weight-*`
tokens in `:root` (`globals.css`) — never write `font-weight: 300` in component CSS, use `var(--weight-…)`.
Rules for thin type:
- Weight 200 is for **large** type (≥ ~40px). Below that use 300 (`--weight-heading`) or more.
- Thin type is always `ink` (or `on-dark` on ink). Never `muted`, never a lowered opacity. `wood` only for huge numerals.
- The bigger the type, the tighter the tracking (`--tracking-display`); labels go the other way (`+0.14em`, weight 500).
- No italics, no outlined (`text-stroke`) type — neither exists in this language. Emphasis = weight contrast (200 next to 600) or scale.
- Headings wrap with `text-wrap: balance` (global on h1–h4); body with `pretty` (`type-body`).

Dark surfaces: put **`on-dark`** on the wrapper (or use `<Section tone="ink">`, `<Card tone="ink">`).
It sets ink background + light text and re-points the variables components read (`--focus-ring`,
`--label-color`, `--body-color`, `--rule-color`, `--accent-text`, `--section-bg`), so labels, chips,
section numbers and focus rings recolour themselves. Don't hand-colour children.

## 2. Layout rules

- **Containers:** `site` 104rem (marketing, library rails) · `content` 72rem (most app/admin pages) · `narrow` 40rem (auth, forms, prose). Always with the gutter — use `PageShell` / `Section` / `Container`, don't invent `max-w-*` + `px-*` pairs.
- **Rhythm:** one `Section` = `py-section`. `size="compact"` halves it for dense app pages. Alternate `cream` → `paper` to separate sections; same-tone neighbours get `rule`.
- **Sharp corners:** no `rounded-*` anywhere (avatars may be square too). **No shadows** on UI; depth comes from hairlines and tone.
- **Paper grain:** one fixed, static layer of fine specks sits over every page (`body::before` in `site.css`), and dark surfaces (`on-dark`, `Section tone="ink"`, `Card tone="ink"`, footer) carry light specks in their own background. Strength: `--grain-strength` in `site.css` (`0` = off). If you set your own dark background, write `background: var(--color-ink) var(--grain-light)`. Don't add other textures, blurs or gradients-as-decoration.
- **Hairlines:** 1px. `border-ink` for the frame/top rule of a block (plan card, list top, page-title underline); `border-line` between rows inside it. Tables = top `border-ink`, rows `border-line`, no zebra.
- **Gold is for graphics only:** the stick, progress bars, rule fills, underline sweeps, badge *backgrounds* with ink text, the featured button on ink. Never gold text or 1px gold borders carrying meaning on a light background (1.9:1). Need an accent in text? `text-wood`. On ink, gold text is fine.
- **Text contrast (AA):** on light use only `ink`, `ink-soft`, `muted`, `wood`, `danger`, `success`. On ink use `on-dark`, `on-dark-muted`, `gold`. Don't lower opacity on text.
- **One `<h1>` per page** — `PageShell title` renders it. Sections use h2, cards h3/h4.
- **Fixed header:** the root layout already renders `SiteHeader` + a spacer and `SiteFooter`. Pages never add top padding for the header. Only a full-bleed hero/player may slide under it: `<PageShell overlayHeader>` (or `data-header-overlay` on your `<main>`) and then pad the top yourself with `pt-header`.
- **Focus:** global 2px outline (`--focus-ring`: ink on light, gold on dark). Never `outline-none` without a replacement.
- Breakpoints used by the system: 640 / 768 / 1024. Design for 375 first; the desktop nav appears at 1024.

## 3. Components

```tsx
import { PageShell, Section, Container, SectionHead, Button, ButtonLink, Field, Chip, Card,
  LessonCard, Rail, Placeholder, Lines, Reveal, Magnetic, ScrollShift, ScrollRule, ScrollWords, CountUp,
  SmoothScroll, Mark, Arrow, Chevron, PlayIcon, LockIcon, SearchIcon, CheckIcon, CloseIcon,
} from '@/components/site'
```

All are server-component friendly (only `Rail`, the motion helpers and `SiteHeader` are client components — you can still render them from a server page). All take `className`.

**PageShell** — the `<main id="main">` of a page. Props: `title` | `titleLines` (→ the h1), `eyebrow`, `num`, `lead`, `actions` (slot at the end of the title row), `width` (`site`|`content`|`narrow`|`full`), `tone` (`cream`|`paper`), `flush` (no vertical padding — when the body is all `<Section>`s), `overlayHeader`.
```tsx
<PageShell width="content" eyebrow="האזור האישי" title="הפרופיל שלי" lead="פרטים, מנוי והיסטוריית צפייה."
  actions={<ButtonLink href="/packages" variant="secondary" size="sm">ניהול מנוי</ButtonLink>}>…</PageShell>
```

**Section** / **Container** — `Section`: `tone` (`cream`|`paper`|`chalk`|`ink`), `width` (as above; `full` = no container, needed for `Rail`), `size` (`default`|`compact`), `rule`, `id`, `labelledBy`, `label`. `Container`: `width`.

**SectionHead** — numbered eyebrow `01 ──── label`, optionally with the heading under it. Props: `num?`, `label`, `lines?: ReactNode[]` (masked, hand-broken lines) **or** `title?`, `as` (`h2` default), `size` (`display`|`h1`|`h2`), `id`, `reveal` (default `true`).
```tsx
<SectionHead num="02" label="המנוי שלי" title="פרטי חיוב" id="billing" />
```

**Button / ButtonLink** — `variant`: `primary` (ink fill, gold sweep on hover) · `secondary` (outline) · `quiet` (underlined text link). `size`: `sm`|`md`|`lg`. `tone="dark"` on ink (primary turns gold). `block`, `arrow`. `Button` is a real `<button>` (`type="button"` by default — pass `type="submit"`); `ButtonLink` takes `href` (internal → `next/link`; `#anchor`, `mailto:`, `https:` → `<a>`).
One primary per view. Disabled: `disabled` (button) — for loading swap the label (`שולחת…`).
```tsx
<Button type="submit" arrow disabled={loading}>{loading ? 'שולחת…' : 'שמירה'}</Button>
<ButtonLink href="/videos" variant="quiet" arrow>לכל השיעורים</ButtonLink>
```

**Field** — label + control + hint/error with ids/aria wired. `label`, `error?`, `hint?`, `optional?`, `hideLabel?`, `as` (`input` default | `textarea` | `select`), plus every native prop (incl. `ref`, so `{...register('email')}` works). `type="email|tel|url|password|number"` is typed LTR and stays right-aligned automatically.
```tsx
<Field label="אימייל" type="email" autoComplete="email" required error={errors.email?.message} {...register('email')} />
<Field as="select" label="רמה" value={level} onChange={…}><option>כל הרמות</option></Field>
```
Bare control without the wrapper (search bars, table filters): `className="ng-input"`.

**Chip** — `tone`: `outline` (default) | `solid` (ink) | `gold` (badge) | `paper`; `size`: `sm`|`md`; `as`: `span`|`li`|`button`. `as="button"` + `selected` = filter toggle (`aria-pressed`). Group with `<ul className="ng-tags">` or `flex flex-wrap gap-2`.

**Card** — framed surface. `tone` (`cream`|`chalk`|`paper`|`ink`), `border` (`ink`|`line`|`none`), `pad` (`none`|`md`|`lg`), `href` (whole card is a link), `as`, `labelledBy`. It is a flex column — `mt-auto` pushes a footer/CTA down.

**LessonCard** — one link. `href`, `title`, `thumbnail?` (else designed Placeholder), `category?`, `description?`, `duration?` (seconds → "24 דק׳", or a string), `level?`, `progress?` (0–1 → gold bar + `progressbar` role), `locked?` (lock badge, dimmed image, "למנויות" chip), `meta?` (extra chips), `ratio` (`16/9`), `tone`/`seed` (placeholder look), `titleAs`.

**Rail** — horizontal RTL scroll-snap row; native scrolling, arrows only on hover devices. `title?`, `titleAs`, `eyebrow?`, `count?`, `href?`/`hrefLabel?` ("see all"), `label?`, `size` (`sm`|`md`|`lg` card width), `contained?`. Each direct child becomes an `<li>`.
Place it in a **full-width** parent so it bleeds to the screen edge while its head stays on the grid; inside a container pass `contained`.
```tsx
<Section width="full" size="compact">
  <Rail title="המשיכי לצפות" count="4 שיעורים" href="/videos">
    {items.map((v, i) => <LessonCard key={v.id} href={v.href} title={v.title}
      thumbnail={v.thumb} duration={v.seconds} level={v.level} progress={v.progress} seed={i} />)}
  </Rail>
  <Rail title="נשימה" href="/videos/נשימה">…</Rail>   {/* stacked rails space themselves */}
</Section>
```
Grid instead of rail: `grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3` (4 at `xl` on `site` width) of `LessonCard`s.

**Placeholder** — see §6 (imagery policy). `label`, `ratio` (`"4/5"`), `src?`, `alt?`, `tone` (`linen`|`sand`|`wood`|`ink`), `seed` (0–5 composition), `parallax?`, `sizes`, `priority`, `objectPosition`, `bare?` (no caption).

**Icons** — `Mark` (logo), `Arrow` (long, for CTAs), `Chevron` (`back`), `PlayIcon`, `LockIcon`, `SearchIcon`, `CheckIcon`, `CloseIcon`. 16px, 1.25 stroke, `currentColor`, decorative (`aria-hidden`) — label the button, not the icon. Need another? Add it to `icons.tsx` in the same style; don't mix in filled heroicons.

**SiteHeader / SiteFooter** — already in the root layout. Nav comes from `useAuth()`; the footer's account column too (`FooterAccountLinks`); footer contact links come from `src/config/site.ts` (`null` = not rendered). Don't render them in pages.

## 4. Motion rules

- **Content is visible by default.** Reveal styles only apply once `<MotionFlag>` (root layout) sets `html[data-motion="on"]` — i.e. JS is running and the visitor did not ask for reduced motion. Never hide content with your own CSS waiting for JS.
- **Transform and opacity only**, eased with `ease-editorial`, 0.4–1.2s. No animated `width/height/top/background-size`, no bounce.
- `prefers-reduced-motion` is handled globally (`globals.css`) and by `useEnhanced()` — use that hook to gate any scroll-driven `motion` values you add.
- `<Reveal kind="fade" delay={n}>` (default) fades a block up on enter; `kind="lines"` + `<Lines lines={[…]}>` raises a heading line by line; `kind="frame"` lifts a curtain off an image. `as` picks the element; `delay` is a stagger index. Use it on section-level blocks (heading, intro, a card row) — **not** on every list item of a 60-item grid, and not on anything above the fold of an app page.
- `<Reveal kind="frame">` also lets the image inside settle from 112% to 100% while the curtain lifts.
- `Magnetic` wraps the one primary CTA of a marketing view. `ScrollShift`/`parallax`, `ScrollRule`, `ScrollWords`, `CountUp`: marketing only.
- `<CountUp value={2015} from={1985} />` counts a real figure up once when it scrolls in (server / reduced motion render the final value).
- **CSS scroll timelines** (`animation-timeline: view()` / `scroll()`) are used for decoration that follows the scrollbar: the hero layers leaving, the discipline band drifting, the method rules "inking", the footer wordmark rising. Always inside `@supports (animation-timeline: view())` **and** `@media (prefers-reduced-motion: no-preference)`, transform/opacity/`rotate`/`scale` only, and the un-animated state must be the finished design (browsers without support simply show it). Put the entrance animation and the scroll animation on **different elements** (or different properties: `scale` vs `rotate`), otherwise one overrides the other. See the MOTION block of `home.css`.
- The stick: draw it with `scale: 1 0 → 1 1` and angle it with `rotate` (individual properties), so both can animate independently.
- `SmoothScroll` (Lenis) is **homepage only**. Don't add it to pages with a player, modal or inner scroller.
- App pages (library, player, profile, admin) should feel instant: hover states + at most one reveal for the page head.

## 5. RTL do / don't

- **Do** use logical utilities: `ms-/me-`, `ps-/pe-`, `start-/end-`, `text-start/text-end`, `border-s/border-e`, `inset-inline-*`. **Don't** use `ml/mr/pl/pr/left/right/text-left/text-right`.
- Flex/grid already flow right-to-left; never add `flex-row-reverse` to "fix" order.
- "Forward" is **left**. `Arrow` and `Chevron` already point the right way — don't rotate them. For a custom directional transform multiply by `var(--dir)` (−1 in RTL): `translateX(calc(var(--dir) * 6px))`.
- Lines that grow from the start edge: `transform-origin: 100% 50%` in RTL (see `.ng-rule-fill`).
- Wrap latin/numeric fragments: `<span dir="ltr">₪99</span>`, `<span dir="ltr">24:10</span>`, `lang="en"` on English tags. Inside a Hebrew sentence in a JS string use isolates `⁦…⁩` (see `content/home.ts`).
- Number + unit in Hebrew ("24 דק׳", "9 שיעורים") needs nothing. Prices: `₪` before the number, inside `dir="ltr"`.
- E-mail/phone/password inputs: let `Field` handle direction. Don't set `text-left`.
- Address the user in feminine singular, as the existing copy does (התחילי, בחרי, המשיכי).
- Horizontal scrollers: use `Rail`. `scrollLeft` is negative in RTL — don't hand-roll.

## 6. Imagery and placeholder policy

Proper photography does not exist yet for most slots. **Never** use stock photos or empty grey boxes.

**Allowed real imagery**
- Noa's own photographs (the hero photo, the quote avatar).
- **Curated stills from her own lessons**: a frame chosen by hand from the thumbnail of one of her Vimeo
  lessons, cropped and exported for a specific slot. They live in `public/img/stills/` (homepage slots) and
  `public/img/stills/folders/` (folder covers); `public/img/stills/README.md` lists every file, its slot and
  its source video, and how to swap one. Rules for a curated still:
  - chosen for the slot, not automatic — check the crop at 375 and 1440 and set `position` (CSS
    `object-position`) so the face and body stay in frame;
  - Noa only on public pages: no frame that shows a student's face (group-class frames only when nobody is
    identifiable);
  - JPEG/WebP, about the slot's ratio, under ~250 KB, with a real Hebrew `alt`;
  - wired through `src/content/home.ts` (`src`, `alt`, `position`) or `src/lib/folder-covers.ts`
    (`CURATED_FOLDER_COVERS`) — an image uploaded in /admin/folders always wins over a curated cover.
- Real lesson thumbnails / folder images inside the library go through `LessonCard thumbnail` /
  `Placeholder src` (Vimeo and Supabase hosts are optimised by `next/image`; any other host falls back to `<img>`).

**Still not allowed:** a *random* Vimeo frame dropped in as art (uncurated, uncropped, whatever came first),
stock photography, AI-generated people.

**When there is no image yet**
- The slot is a `<Placeholder label="…" ratio="…" />` — the label says in Hebrew what will be shot
  ("תמונת נועה — דיוקן"); it prints on the frame with the ratio so the owner sees what is missing. The frame
  itself is drawn as a small still life of the brand (a wall, two panes of window light, the breath disc, the
  stick and its shadow); `seed` changes the composition and the angle of the light.
- When the real file arrives, add `src` + `alt` to the same element. The box does not move.
- Vary `tone` and `seed` between neighbours so a grid doesn't look stamped.

No invented data on real pages: no fake counts, categories, testimonials or contact details. Copy that needs
the owner's approval is marked `// TODO(noa): confirm` (see `src/content/home.ts`); contact details live in
`src/config/site.ts`.

## 7. Page recipe

```tsx
// src/app/profile/page.tsx  (server or 'use client' — both work)
import { PageShell, SectionHead, Card, Field, Button, ButtonLink, Chip } from '@/components/site'

export default function ProfilePage() {
  return (
    <PageShell width="content" eyebrow="האזור האישי" titleLines={['הפרופיל', 'שלי']} lead="פרטים אישיים ומנוי.">
      <div className="grid gap-x-12 gap-y-16 lg:grid-cols-12">
        <section className="lg:col-span-7" aria-labelledby="details">
          <SectionHead num="01" label="פרטים" title="פרטים אישיים" id="details" />
          <form className="mt-8 grid gap-5 border-t border-ink pt-8">
            <Field label="שם מלא" name="name" required />
            <Field label="אימייל" name="email" type="email" required />
            <Button type="submit" className="justify-self-start" arrow>שמירה</Button>
          </form>
        </section>
        <aside className="lg:col-span-5">
          <Card tone="ink" pad="lg">
            <p className="type-label">המנוי שלך</p>
            <p className="type-h3 mt-4">מנוי שנתי</p>
            <Chip tone="gold" className="mt-4 self-start">פעיל</Chip>
            <ButtonLink href="/packages" tone="dark" variant="secondary" block className="mt-10">ניהול מנוי</ButtonLink>
          </Card>
        </aside>
      </div>
    </PageShell>
  )
}
```
Library-style page: `<PageShell width="full" flush title=…>` + one `<Section width="full" size="compact">` holding stacked `Rail`s (continue-watching rail first, with `progress`).
Auth page: `<PageShell width="narrow" title="כניסה">` + `Field`s + one primary `Button block`.

## 8. Migrating an old page

1. Wrap in `PageShell`; delete the page's own `<main>`, `min-h-screen`, top padding, hex colours (`bg-[#…]`, `text-[#…]`) and `var(--color-primary|sage|charcoal…)`.
2. Replace `font-heading`/`font-body`, `section-padding`, `fade-in-up`, `reveal-on-scroll`, `btn-primary`, `rounded-*`, `shadow-*` with tokens/components above.
3. Old sage green and `--color-primary` gold-as-text have no place in the new palette: success → `text-success`, links/accents → `text-ink` underlined or `text-wood`.
4. Toasts: keep `react-hot-toast` — already themed in the root layout.
5. When nothing references them any more, delete the **LEGACY** block at the bottom of `globals.css` and `src/components/ui/*`.

Don't edit `site.css` class internals from page code; if a component lacks a variant, add a prop to the component so the next page gets it too.
