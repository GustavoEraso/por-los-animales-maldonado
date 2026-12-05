# PLAM Design System — Cartoon Sticker

This document is the visual and interaction reference for the Por Los Animales Maldonado
website. It describes the cartoon-sticker design system that replaced the previous
neo-brutalist direction.

**Source of truth:** `src/app/globals.css` (Tailwind v4 `@theme` block). If this document and
the code disagree, the code wins and this document must be updated.

**Scope:** public site and admin. Public pages are the reference implementation; admin pages
reuse the same tokens and recipes.

---

## 1. Design principles

1. **Handmade, not corporate.** Cards look like stickers placed by hand: warm paper,
   imperfect rotations, thick cut-paper borders and soft offset shadows.
2. **Playful but readable.** The personality comes from typography, color and shape. Body
   copy stays dark, large enough and high contrast.
3. **Warm and optimistic.** Cream paper, sunshine yellow, forest green and a coral red.
   No pure black, no pure white, no cold grays as primary surfaces.
4. **One system, few recipes.** Buttons, cards, labels and inputs come from shared recipes in
   `src/lib/uiStyles.ts` and `src/app/globals.css`. New one-off styles are a last resort.
5. **Mobile first.** Most visitors browse on phones. Touch targets, carousels and grids are
   designed at 390px first.
6. **Motion with manners.** Animation supports the playful tone but never blocks reading,
   never hijacks scroll and always respects `prefers-reduced-motion`.
7. **Same language, different density.** Admin screens use the exact same palette,
   typography and sticker recipes as the public site, but with denser spacing, smaller
   controls and a functional information hierarchy. The admin is not a separate theme.

---

## 2. Architecture and source of truth

### 2.1 Where the design lives

| Concern                                 | File                       | Notes                             |
| --------------------------------------- | -------------------------- | --------------------------------- |
| Color, fonts, radii, shadows, keyframes | `src/app/globals.css`      | Tailwind v4 `@theme inline` block |
| Sticker utilities and textures          | `src/app/globals.css`      | `@layer utilities`                |
| Admin primitives                        | `src/app/globals.css`      | `@layer components` (`admin-*`)   |
| Button, card, badge, input recipes      | `src/lib/uiStyles.ts`      | Shared class strings              |
| Deterministic card rotation             | `src/lib/stickerTilt.ts`   | Stable hash, SSR-safe             |
| Sponsor background tones                | `src/lib/sponsorColors.ts` | Stored values + Tailwind classes  |
| Chart palette for D3                    | `src/lib/chartColors.ts`   | Mirrors the Tailwind tokens       |
| Font loading                            | `src/app/layout.tsx`       | `next/font/google`                |
| Tailwind content paths                  | `tailwind.config.js`       | No design tokens here             |

`tailwind.config.js` only declares content paths. Do not add palette or typography there.
All tokens belong in the `@theme` block so Tailwind generates the matching utilities.

### 2.2 Tailwind v4 conventions

- Tokens use the `--color-*`, `--font-*`, `--radius-*`, `--shadow-*` and `--animate-*`
  namespaces.
- Utility names derive from the token name, for example `--color-paper` produces
  `bg-paper`, `text-paper`, `border-paper`, `from-paper`, `ring-paper`, and so on.
- Custom utilities live in `@layer utilities` and use `var(--color-*)` references instead of
  hard-coded hex values.
- Never hard-code brand hex values in components. Use tokens.

---

## 3. Color system

### 3.1 Core palette

| Token          | Hex       | Role                           | Typical usage                                     |
| -------------- | --------- | ------------------------------ | ------------------------------------------------- |
| `ink`          | `#241f19` | Primary text and dark surfaces | Headings, body copy, outlines, dark cards         |
| `paper`        | `#f6efd8` | Page background                | Body background, section backgrounds, soft fills  |
| `paper-light`  | `#fffdf7` | Card and control surface       | Card bodies, inputs, sticker borders              |
| `signal`       | `#e23a2e` | Urgent / donation accent       | Donate buttons, alerts, active filters            |
| `sun`          | `#ffd21e` | Primary accent                 | Eyebrows, highlights, sticker titles, hover fills |
| `pink`         | `#ff9eb5` | Playful secondary accent       | Female animal stickers, small decorative tags     |
| `green-forest` | `#3f7d2e` | Primary action and nature      | Primary buttons, success states, focus ring       |
| `green-dark`   | `#28551f` | Deep contrast surface          | Dark green sections, sponsor dark tone            |

The legacy brand names `cream-light`, `amber-sunset` and `caramel-deep` were removed. Their
old values were identical aliases of `paper`, `sun` and `signal`; see section 3.6.

### 3.2 Color rules

- Page background is `bg-paper`; cards sit on it with `bg-paper-light`.
- Primary text is `text-ink`. Never use pure black (`#000`) or pure white (`#fff`) as a
  surface; `paper-light` is the lightest surface.
- Secondary text uses `text-ink/70` or `text-ink/60`. Avoid opacity below `/55` for anything
  the user must read.
- Metadata, captions and disabled states can use `text-ink/45` to `text-ink/55`.
- Borders on cards are `border-paper-light` (the cut-paper edge). Borders on controls are
  `border-ink/10` or `border-ink` for stronger definition.
- `signal` is reserved for donation and urgency. Do not use it as a general decorative fill.
- `pink` is a small accent. Do not use it for large body areas.
- Green is the primary action color. `green-forest` on `paper-light` text is the main
  conversion button.

### 3.3 Opacity conventions

| Pattern                        | Use                                           |
| ------------------------------ | --------------------------------------------- |
| `text-ink`                     | Headings, primary body copy, values           |
| `text-ink/70`                  | Section descriptions, supporting paragraphs   |
| `text-ink/60`                  | Card metadata, dates                          |
| `text-ink/55`                  | Uppercase attribute lines, labels             |
| `text-ink/45`                  | Hints, helper captions, carousel instructions |
| `bg-paper` on `bg-paper-light` | Inset areas, image placeholder, chips         |
| `border-ink/10`                | Soft borders on controls and dividers         |
| `bg-ink/5` to `bg-ink/10`      | Subtle separators and disabled surfaces       |

### 3.4 Public vs admin

Both surfaces share the same tokens. The difference is density and hierarchy, not color.

| Aspect     | Public site                                                  | Admin panel                                                            |
| ---------- | ------------------------------------------------------------ | ---------------------------------------------------------------------- |
| Background | `bg-paper` or `paper-section`                                | `bg-paper` with `admin-page` padding                                   |
| Cards      | Sticker cards with 4px paper-light borders and large shadows | `admin-panel` (prominent) or `admin-card` / `admin-panel-soft` (dense) |
| Headings   | Large `StickerText` display type                             | `admin-title` with `admin-eyebrow` and `admin-subtitle`                |
| Controls   | `px-6 py-3` pill buttons                                     | `min-h-10` to `min-h-11` buttons with `text-sm`                        |
| Tables     | Rare                                                         | `admin-table-wrap` + `admin-table`                                     |
| Density    | Spacious, editorial                                          | Compact, task-focused                                                  |
| Decoration | Tilt, textures, handwritten accents                          | Minimal tilt; decoration only on cards and modals                      |

Admin rules:

- Admin pages must start with `admin-page` (padding and bottom space).
- Page headers use `admin-page-header`, `admin-eyebrow`, `admin-title` and `admin-subtitle`.
- Admin panels use `admin-panel` for prominent content and `admin-card` for dense blocks.
- Tables use `admin-table-wrap` and `admin-table`, never raw gray borders.
- Forms use `.sticker-input`, `admin-label`, `admin-help` and `admin-error`.
- Icon-only actions use `admin-icon-button` (44px minimum).
- Do not tilt admin rows, tables or form controls.

### 3.5 Forbidden classes

These utilities are not part of the design system. Do not introduce them in new code:

| Forbidden                                                            | Why                                         | Use instead                                                                  |
| -------------------------------------------------------------------- | ------------------------------------------- | ---------------------------------------------------------------------------- |
| `gray-*`, `slate-*`, `zinc-*`, `neutral-*`, `stone-*`                | Cold grays break the warm paper palette     | `ink`, `paper`, `paper-light` with opacity                                   |
| `blue-*`                                                             | Not part of the palette                     | `sun` for info surfaces, `green-forest` for links, `ink` for neutral actions |
| `purple-*`, `pink-*` for large surfaces                              | Not semantic tokens                         | `ink`, `signal`, `pink` only as a small accent                               |
| `red-*`                                                              | Bypasses the semantic alert color           | `signal`                                                                     |
| `rounded-lg` / `rounded-xl` / `rounded-3xl`                          | Inconsistent with sticker radii             | `rounded-2xl`, `rounded-sticker`, `rounded-sticker-lg`                       |
| `shadow-sm` / `shadow-md` / `shadow-lg` / `shadow-xl` / `shadow-2xl` | Neutral shadows break the sticker elevation | `shadow-sticker-sm`, `shadow-sticker`, `shadow-sticker-lg`                   |
| `bg-white` / `text-white`                                            | Pure white is not a surface token           | `bg-paper-light` / `text-paper-light`                                        |
| `bg-gradient-*`                                                      | The system uses flat fills and texture      | `bg-signal`, `bg-sun`, `paper-section`                                       |
| `brutal-*`, `cream-light`, `amber-sunset`, `caramel-deep`            | Removed legacy design                       | See section 3.6                                                              |

### 3.6 Legacy token migration

These tokens no longer exist. If they appear in a diff, replace them:

| Removed token  | Replacement | Visual result               |
| -------------- | ----------- | --------------------------- |
| `cream-light`  | `paper`     | Identical value (`#f6efd8`) |
| `amber-sunset` | `sun`       | Identical value (`#ffd21e`) |
| `caramel-deep` | `signal`    | Identical value (`#e23a2e`) |

`green-forest` and `green-dark` remain part of the cartoon palette and keep their names.

Also removed:

| Removed                    | Replacement                                |
| -------------------------- | ------------------------------------------ |
| `shadow-brutal-sm`         | `shadow-sticker-sm`                        |
| `shadow-brutal`            | `shadow-sticker`                           |
| `shadow-brutal-lg`         | `shadow-sticker-lg`                        |
| `--shadow-brutal-paper-sm` | `shadow-sticker-sm`                        |
| `--shadow-brutal-paper`    | `shadow-sticker`                           |
| `.brutal-input`            | `.sticker-input`                           |
| `.brutal-card`             | `.sticker-card`                            |
| `.brutal-card-interactive` | `.sticker-card-interactive`                |
| `.brutal-sticker`          | `.sticker-label` or `<Sticker />`          |
| `.brutal-rule`             | `border-t-2 border-ink` or `border-ink/10` |

### 3.7 Sponsor tone keys

`src/lib/sponsorColors.ts` stores these values in Firestore. **Do not rename the stored keys**
without a data migration. Only the Tailwind class strings change.

| Stored value | Label     | Classes                      |
| ------------ | --------- | ---------------------------- |
| `cream`      | Crema     | `bg-paper text-green-dark`   |
| `amber`      | Ámbar     | `bg-sun text-green-dark`     |
| `caramel`    | Caramelo  | `bg-signal text-white`       |
| `forest`     | Bosque    | `bg-green-forest text-white` |
| `dark`       | Oscuro    | `bg-green-dark text-paper`   |
| `none`       | Sin fondo | No wrapper                   |

---

## 4. Typography

### 4.1 Families

| Token              | Family  | Loaded in                       | Role                                         |
| ------------------ | ------- | ------------------------------- | -------------------------------------------- |
| `font-sans`        | Nunito  | `layout.tsx` as `--font-nunito` | Body copy, UI labels, forms                  |
| `font-display`     | Baloo 2 | `layout.tsx` as `--font-baloo`  | Headings, buttons, card titles, numbers      |
| `font-handwritten` | Caveat  | `layout.tsx` as `--font-caveat` | Short emotional phrases, signatures, accents |

Body defaults to Nunito through the `body` rule in `globals.css`. Do not set a different
default family on pages.

### 4.2 Type scale

| Role             | Classes                                                                       | Notes                                 |
| ---------------- | ----------------------------------------------------------------------------- | ------------------------------------- |
| Hero title       | `font-display text-5xl font-extrabold leading-[0.95] sm:text-6xl lg:text-7xl` | Use `StickerText` when possible       |
| Section title    | `font-display text-4xl font-extrabold leading-[1.15] sm:text-5xl lg:text-6xl` | Produced by `SectionHeading`          |
| Subsection title | `font-display text-3xl font-extrabold leading-tight`                          | Cards, CTAs                           |
| Card name        | `font-display text-2xl font-extrabold leading-none`                           | Inside `StickerText` with `size="sm"` |
| Eyebrow          | `text-[11px] font-extrabold uppercase tracking-[0.14em]`                      | Pill above headings                   |
| Body large       | `text-base font-semibold leading-relaxed sm:text-lg`                          | Section descriptions                  |
| Body             | `text-sm font-semibold leading-relaxed`                                       | Default paragraphs                    |
| Metadata         | `text-xs font-extrabold uppercase tracking-wide`                              | Attributes, dates, chips              |
| Micro label      | `text-[10px] font-extrabold uppercase tracking-wide`                          | Badges on images                      |

### 4.3 Typography rules

- Display font for headings, buttons, numbers and sticker titles only. Never for long body
  copy.
- Body copy uses `leading-relaxed` or `leading-snug`; never tight leading below `1.2` outside
  display headings.
- Uppercase labels always include tracking (`tracking-wide` or `tracking-[0.14em]`) and a
  heavy weight.
- Maximum paragraph width is `max-w-2xl` for section descriptions and `max-w-prose` for
  article-style text.
- Do not use more than two font families in one component. Handwritten text is a single
  short phrase, not a paragraph.

### 4.4 StickerText

`StickerText` renders plotter-cut lettering with a fill plus two vector strokes. It uses a
single grid cell and `::before`/`::after` layers, so fill and outline stay aligned at any
size.

```tsx
<StickerText as="h2" text="Adopciones recientes" tone="yellow" />
```

| Prop        | Values                                    | Default   |
| ----------- | ----------------------------------------- | --------- |
| `as`        | `span`, `h1`, `h2`, `h3`, `p`             | `span`    |
| `tone`      | `yellow`, `white`, `green`, `pink`, `ink` | `yellow`  |
| `size`      | `default`, `sm`                           | `default` |
| `className` | Extra typography/positioning classes      | None      |
| `id`        | Anchor id                                 | None      |

Rules:

- Only short text. It is not suitable for paragraphs or multi-line body copy.
- Always pass `font-display` and a weight through `className` when used as a heading.
- `size="sm"` reduces the stroke from `4px/10px` to `2.5px/6px`; use it for card names and
  small stickers.
- `tone="ink"` is for light lettering on dark surfaces. `tone="white"` is for dark or busy
  photos.
- Keep the rotation subtle (`-rotate-1` to `rotate-1`).

### 4.5 Handwritten accent

Use `.handwritten` for emotional one-liners such as “Porque ellos también merecen una
segunda oportunidad”. Pair it with `brush-underline` to highlight one word with a yellow
marker stroke. Never use it for navigation, buttons or form labels.

---

### 4.6 Admin typography

Admin headings inherit `font-display` from the global `h1` to `h4` rule in `globals.css`.
Use the page-title recipe intentionally:

| Role             | Classes                                                                    |
| ---------------- | -------------------------------------------------------------------------- |
| Page eyebrow     | `admin-eyebrow`                                                            |
| Page title       | `admin-title`                                                              |
| Page description | `admin-subtitle`                                                           |
| Panel title      | `font-display text-xl font-extrabold text-ink`                             |
| Card metric      | `font-display text-3xl` to `text-5xl font-extrabold leading-none text-ink` |
| Field label      | `admin-label`                                                              |
| Helper text      | `admin-help`                                                               |
| Error text       | `admin-error`                                                              |
| Table header     | Provided by `.admin-table th`                                              |

Rules:

- Admin page titles use `admin-title`, never a raw `text-4xl font-bold` string.
- Section headings inside a page use the display family at `text-xl` or `text-2xl`.
- Body copy remains Nunito at `text-sm` or `text-base`.
- Numeric metrics use the display family and `leading-none`.
- Do not use `font-handwritten` in admin, except for an explicit brand accent.

## 5. Layout and spacing

### 5.1 Containers

| Pattern          | Classes                      | Usage                                         |
| ---------------- | ---------------------------- | --------------------------------------------- |
| Standard section | `px-4 py-16 sm:px-6 lg:px-8` | Wrapper with horizontal gutters               |
| Inner container  | `mx-auto w-full max-w-6xl`   | Content width, aligned with the header/footer |
| Narrow content   | `mx-auto w-full max-w-3xl`   | Empty states, legal or long-form text         |
| Grid page        | `mx-auto w-full max-w-7xl`   | Dense galleries such as `/adopta/adoptados`   |

The standard composition is:

```tsx
<section className="paper-section border-b-2 border-ink/10 px-4 py-16 sm:px-6 lg:px-8">
  <div className="mx-auto w-full max-w-6xl">{/* content */}</div>
</section>
```

### 5.2 Full-bleed sections

Carousels must reach both viewport edges. The heading stays aligned with the rest of the
page, but the track lives outside the `max-w-6xl` container.

```tsx
<section className="paper-section border-b-2 border-ink/10 py-16">
  <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
    <SectionHeading eyebrow="Finales felices" title="Adopciones recientes" />
  </div>

  <div className="mt-8">
    <AdoptionCarousel adoptions={recentAdoptions} viewAllHref="/adopta/adoptados" />
  </div>
</section>
```

Rules:

- The outer `<section>` has **no** horizontal padding.
- The heading block owns the gutters.
- The carousel track starts at `x = 0` and reaches the right viewport edge.
- Carousel controls keep their own padding (`pl-4 pr-4 sm:pl-6 sm:pr-6 lg:pl-8 lg:pr-8`).
- Do not wrap a carousel in `max-w-6xl`, `px-*` or `overflow-hidden` unless the component
  itself handles full-bleed behavior.

`LogoCarousel` already renders a full-width `<section className="relative w-full
overflow-hidden bg-paper py-6">`. Place it outside constrained containers.

### 5.3 Grids

| Content              | Classes                                                               |
| -------------------- | --------------------------------------------------------------------- |
| Animal gallery       | `grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4` |
| Adoption gallery     | Same as animal gallery                                                |
| Stats                | `grid grid-cols-1 gap-4 sm:grid-cols-3`                               |
| Two-column editorial | `grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center`              |
| Card list            | `flex flex-col gap-4` or `gap-6`                                      |

Always use responsive grid classes instead of fixed widths.

### 5.4 Spacing rhythm

- Base unit is 4px (Tailwind `1`).
- Common gaps: `gap-2` (tight chips), `gap-4` (card internals), `gap-6` (grid), `gap-10`
  (editorial columns).
- Section padding: `py-12` for compact bands, `py-14` for sponsor strips, `py-16` for
  standard sections, `py-20` for hero-adjacent blocks.
- Card padding: `p-4` for compact cards, `p-5` to `p-6` for stat cards, `p-6` to `p-8` for
  CTAs.
- Do not mix arbitrary pixel values when a Tailwind step exists.

---

### 5.5 Admin layout

The admin shell is built in `src/app/plam-admin/DashboardLayout.tsx`. The route
`layout.tsx` wraps that client shell in a `Suspense` boundary so `usePathname` can
suspend while Cache Components prerenders dynamic route segments. The panel owns its
own chrome: the public header and footer rendered by the `(main)` layout are not
mounted inside the panel.

| Element         | Behavior                                                                                   |
| --------------- | ------------------------------------------------------------------------------------------ |
| Desktop sidebar | Sticky at `top-3`, `h-[calc(100vh-1.5rem)]`, green sticker panel with `rounded-sticker-lg` |
| Sidebar toggle  | Collapses between `w-64` and `w-20`; labels hide but icons remain                          |
| Sidebar footer  | Revalidate (admins), "Ver sitio" and "Cerrar sesión" actions                               |
| Mobile top bar  | Sticky at `top-0`, logo + menu button                                                      |
| Mobile drawer   | Fixed overlay `z-[70]`, full height, green panel, closes on navigation                     |
| Main content    | `min-w-0 flex-1`; pages own their `admin-page` padding                                     |
| Active nav item | `bg-sun text-ink shadow-sticker-sm` with `aria-current="page"`                             |
| Idle nav item   | `text-paper-light/80` with hover `bg-paper-light/10`                                       |

Admin page shell:

```tsx
<main className="admin-page">
  <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
    <header className="admin-page-header">
      <div>
        <span className="admin-eyebrow">Panel</span>
        <h1 className="admin-title mt-2">Animales</h1>
        <p className="admin-subtitle">Gestión de rescates y adopciones.</p>
      </div>
      <div className="flex flex-wrap gap-2">{/* actions */}</div>
    </header>

    {/* content */}
  </div>
</main>
```

Rules:

- Never mount the public header or footer inside the admin panel.
- Never add another sidebar or top bar inside an admin page.
- Page-level scroll belongs to the document, not to an inner `h-screen` wrapper.
- Use `max-w-7xl` for dashboards and list pages, `max-w-4xl` for detail pages and
  `max-w-3xl` for create/edit forms.
- Keep `pb-24` equivalent space via `admin-page` so the floating action button never covers
  the last control.

### 5.6 Z-index scale

| Layer                  | Value           | Usage                      |
| ---------------------- | --------------- | -------------------------- |
| Page content           | auto            | Cards, tables, forms       |
| Sticky admin top bar   | `z-40`          | Mobile bar                 |
| Floating action button | `z-40`          | `FloatButton`              |
| Global header          | `z-[60]`        | Public `(main)` header     |
| Mobile admin drawer    | `z-[70]`        | Full-screen navigation     |
| Modal                  | `999`           | `Modal` CSS module         |
| Toast                  | Library default | `react-toastify` container |

Do not invent intermediate values. Use the nearest documented layer.

## 6. Shape, borders and elevation

### 6.1 Radii

| Token                | Value            | Usage                                 |
| -------------------- | ---------------- | ------------------------------------- |
| `rounded-sticker`    | `1.75rem` (28px) | Cards, images, panels                 |
| `rounded-sticker-lg` | `2.5rem` (40px)  | Large CTA panels, hero frames, shell  |
| `rounded-2xl`        | `1rem` (16px)    | Admin tables, rows, dense controls    |
| `rounded-full`       | `9999px`         | Pills, buttons, avatars, icon buttons |
| `rounded-[1.25rem]`  | `20px`           | Inputs via `.sticker-input`           |

Cards are never square-cornered. Images inside cards inherit the card radius through
`overflow-hidden`.

### 6.2 Borders

| Pattern                       | Usage                                   |
| ----------------------------- | --------------------------------------- |
| `border-4 border-paper-light` | Cut-paper edge around cards and photos  |
| `border-2 border-ink`         | Strong definition on buttons and labels |
| `border-2 border-ink/10`      | Soft borders on controls and chips      |
| `border-b-2 border-ink/10`    | Section separators on paper             |
| `border-b-2 border-ink`       | Strong section separators, sponsor band |

Avoid 1px borders on public-facing surfaces; the system reads as drawn and cut paper.

### 6.3 Shadows

| Token               | Value                                                            | Usage                             |
| ------------------- | ---------------------------------------------------------------- | --------------------------------- |
| `shadow-sticker-sm` | `0 2px 0 rgb(36 31 25 / 0.12)`                                   | Small labels, chips, icon buttons |
| `shadow-sticker`    | `0 5px 0 rgb(36 31 25 / 0.12), 0 10px 22px rgb(36 31 25 / 0.12)` | Standard cards and buttons        |
| `shadow-sticker-lg` | `0 8px 0 rgb(36 31 25 / 0.12), 0 16px 30px rgb(36 31 25 / 0.14)` | Hover lift and prominent CTAs     |

Shadows are warm and ink-tinted, never gray or blue. Do not combine a sticker shadow with a
custom `drop-shadow` unless it is part of `StickerText`.

---

## 7. Components

### 7.1 Buttons and links

Base recipe from `src/lib/uiStyles.ts`:

```ts
export const BUTTON_BASE =
  'inline-flex items-center justify-center gap-2 rounded-full border-2 px-6 py-3 font-display text-base font-extrabold leading-none transition-all duration-200 disabled:pointer-events-none disabled:opacity-50';
```

| Variant     | Classes                                                              | Usage                                        |
| ----------- | -------------------------------------------------------------------- | -------------------------------------------- |
| `primary`   | `border-paper-light bg-green-forest text-paper-light shadow-sticker` | Main action: adopt, submit, confirm          |
| `secondary` | `border-ink bg-paper-light text-ink shadow-sticker`                  | Secondary action: view all, back             |
| `donate`    | `border-paper-light bg-signal text-white shadow-sticker`             | Donations and urgent money actions           |
| `accent`    | `border-ink bg-sun text-ink shadow-sticker`                          | Playful emphasis: help, share, secondary CTA |

Hover and press:

```ts
const BUTTON_PRESS =
  'hover:-translate-y-0.5 hover:shadow-sticker-lg active:translate-y-0.5 active:shadow-sticker-sm';
```

Usage:

```tsx
<SmartLink href="/adopta" variant="primary">
  Quiero adoptar
  <span aria-hidden="true">→</span>
</SmartLink>
```

Rules:

- Use `SmartLink` for navigation and `getButtonClass()` for `<button>` elements.
- Every button is `rounded-full` with a 2px border.
- Icon-only buttons must be at least `h-11 w-11` (44px) and include `aria-label`.
- Arrow icons are decorative: wrap them in `aria-hidden="true"`.
- Do not create new color combinations for buttons. Pick a variant.
- Disabled state: `disabled:pointer-events-none disabled:opacity-50`.

### 7.2 Cards

Shared recipes:

```ts
export const CARD_BASE =
  'rounded-sticker border-4 border-paper-light bg-paper-light shadow-sticker';
export const CARD_INTERACTIVE =
  'sticker-card-interactive transition-transform duration-200 hover:-translate-y-1';
```

Anatomy of a public card:

1. `rounded-sticker border-4 border-paper-light bg-paper-light shadow-sticker`.
2. Square image area with `aspect-square overflow-hidden bg-paper`.
3. Photo zoom on hover (`group-hover:scale-[1.04]`, `duration-300`).
4. Corner badge or heart icon with `shadow-sticker-sm`.
5. Name in `StickerText` (`tone="pink"` for females, `"yellow"` otherwise), with its own
   tilt.
6. Metadata block with `p-4`, uppercase attributes and a final action line.
7. Hover: `hover:-translate-y-1 hover:rotate-[-0.3deg] hover:shadow-sticker-lg`.

Deterministic tilt:

```tsx
import { getStickerTilt } from '@/lib/stickerTilt';

const cardTilt = getStickerTilt(animal.id);
const nameTilt = getStickerTilt(`${animal.id}-name`);

<article
  className={`group flex h-full flex-col overflow-hidden rounded-sticker border-4 border-paper-light bg-paper-light shadow-sticker transition-all duration-200 hover:-translate-y-1 hover:rotate-[-0.3deg] hover:shadow-sticker-lg ${cardTilt}`}
>
  {/* ... */}
  <span className={`transition-transform duration-200 group-hover:rotate-0 ${nameTilt}`}>
    {/* sticker name */}
  </span>
</article>;
```

Tilt rules:

- Allowed rotations: `-2`, `-1`, `0`, `1`, `2` degrees.
- Use `getStickerTilt(seed)` with a stable seed. Never use `Math.random()`; it causes
  hydration mismatches and unstable layouts.
- Cards straighten on hover (`group-hover:rotate-0` or a near-zero rotation).
- Admin grids and dense tables do not tilt (`adminView` disables it in `Card`).
- Do not tilt text blocks, inputs, buttons or navigation.

### 7.3 Badges, labels and stickers

| Component / utility                | Usage                                  |
| ---------------------------------- | -------------------------------------- |
| `BADGE_BASE`                       | Inline metadata chip on cards          |
| `STICKER_LABEL` / `.sticker-label` | Generic pill label with sticker shadow |
| `<Sticker />`                      | Rotated accent label with a tone       |
| `SectionHeading` eyebrow           | Section-level pill above the title     |

```tsx
<Sticker tone="signal" rotate="-2">
  Urgente
</Sticker>
```

Rules:

- Labels are `rounded-full`, 2px border, uppercase, extrabold, tracking wide.
- Maximum two pills in the same visual group.
- Eyebrows are always `bg-sun text-ink` (light sections) or `bg-sun text-ink` on a
  `border-paper-light` edge (dark sections).
- Status colors: green for adopted/available, signal for urgent/closed, ink for neutral.

### 7.4 Inputs and form controls

Use the shared recipe:

```ts
export const INPUT_BASE = 'sticker-input';
```

```tsx
<label htmlFor="name" className={LABEL_BASE}>
  Nombre
</label>
<input id="name" name="name" className={`${INPUT_BASE} mt-1`} placeholder="Ej: Luna" />
```

`.sticker-input` styles:

- `width: 100%`, `border: 2px solid var(--color-ink)`, radius `1.25rem`.
- Background `paper-light`, text `ink`, padding `0.625rem 0.9rem`.
- Placeholder is `ink` at 45% mix.
- Focus removes the outline and uses a 4px `sun` glow plus a `green-forest` border.

Rules:

- Always pair inputs with a `<label>` and `htmlFor`.
- Use visible helper text instead of placeholder-only instructions.
- Errors use `signal`; success uses `green-forest`.
- Keep the native focus-visible behavior for keyboard users outside inputs.

### 7.5 Section headings

`SectionHeading` composes the eyebrow, `StickerText` title and optional description.

```tsx
<SectionHeading
  eyebrow="Finales felices"
  title="Adopciones recientes"
  description="Animales que encontraron su familia. Conocé sus historias."
/>
```

| Prop          | Values                | Default  |
| ------------- | --------------------- | -------- |
| `eyebrow`     | Short uppercase label | None     |
| `title`       | Short phrase          | Required |
| `description` | One or two sentences  | None     |
| `tone`        | `light`, `dark`       | `light`  |
| `align`       | `left`, `center`      | `left`   |
| `id`          | Anchor id             | None     |

Rules:

- One `SectionHeading` per section.
- Titles are short (2 to 5 words) and use sentence case in Spanish.
- Descriptions stay under ~160 characters on mobile.
- The title is always yellow `StickerText` with `-rotate-1`.

### 7.6 Carousels

#### Adoption carousel

`src/components/AdoptionCarousel/index.tsx`

- Horizontal scroll track with `snap-x snap-mandatory`, `gap-4`, `overflow-x-auto`.
- Card widths: `w-[82vw] max-w-[320px] sm:w-[320px]`.
- Cards: 24 recent adoptions plus one final CTA card linking to `/adopta/adoptados`.
- Autoplay: every 5 seconds, pauses on hover or focus, stops permanently after manual
  interaction (arrow, touch or swipe).
- Manual controls: 44px round buttons with `shadow-sticker-sm`, hover `bg-sun`.
- Wraps around at both ends.
- Uses `scrollbar-hide`.
- Respects `prefers-reduced-motion`: no autoplay and instant scrolling.
- Accessibility: `aria-roledescription="carrusel"`, `aria-label`, labelled controls.

Full-bleed requirement:

- The track must start at the viewport's left edge.
- The section heading remains inside `max-w-6xl` with gutters.
- Controls keep their own horizontal padding so they do not touch the edge.

#### Sponsor carousel

`src/components/LogoCarousel/index.tsx`

- Infinite CSS marquee using `styles.carousel_animate_loop` and a duplicated group.
- Repeats logos until the strip fills the viewport (minimum 10 items per group).
- Pauses on hover.
- Logos are grayscale at 70% opacity and gain color on hover by default.
- `speed={0}` switches to a static centered wrap grid.
- `reverse` flips the animation direction.
- The component is full width by design (`w-full overflow-hidden`); never constrain it.

#### Carousel rules

- Do not nest a carousel inside a `max-w-*` container.
- Do not put `overflow-hidden` on an ancestor of a horizontal scroll track.
- Always provide keyboard-accessible controls.
- Always provide a reduced-motion path.
- Autoplay must pause on hover and focus, and must stop after manual interaction.

### 7.7 Decorative utilities

| Utility               | Effect                                            | Usage                              |
| --------------------- | ------------------------------------------------- | ---------------------------------- |
| `.paper-section`      | Cream background with a subtle two-tone dot grain | Standard public sections           |
| `.halftone`           | Ink dot pattern                                   | Rare decorative panels             |
| `.grain`              | Very subtle noise overlay via `::after`           | Dark image-backed sections         |
| `.handwritten`        | Caveat font                                       | Short emotional phrases            |
| `.brush-underline`    | Yellow marker stroke behind inline text           | Highlight one phrase               |
| `.text-outline`       | 2px ink outline, transparent fill                 | Large decorative type              |
| `.text-outline-paper` | 2px paper-light outline                           | Dark backgrounds                   |
| `.skeleton`           | Shimmer gradient using paper and sun              | Loading placeholders               |
| `.scrollbar-hide`     | Hides scrollbars                                  | Carousels and horizontal scrollers |

Rules:

- Texture is subtle. Never let grain reduce text contrast.
- `halftone` and `grain` are accents, not backgrounds for long text.
- `text-outline` is decorative only; never use it for information.
- The toast shell is styled globally in `globals.css`; do not restyle toasts per page.

### 7.8 Iconography

- Icons live in `src/components/Icons` and accept `size`, `color` and `title`.
- Use `color="currentColor"` so icons inherit text color.
- Decorative icons inside buttons should be `aria-hidden` via the surrounding wrapper, or
  use the icon's `title` when it conveys meaning.
- Preferred sizes: 16 to 20px inside controls, 24 to 32px in feature blocks.
- Icons are line-based with rounded caps to match the friendly tone.

---

### 7.9 Admin primitives

These classes live in `src/app/globals.css` under `@layer components` and are the base for
every admin screen.

| Class                | Purpose                                                                     |
| -------------------- | --------------------------------------------------------------------------- |
| `.admin-app`         | Scopes admin background and heading typography                              |
| `.admin-page`        | Standard page padding (`1.5/2rem` top, `1/1.5/2.5rem` sides, `6rem` bottom) |
| `.admin-page-header` | Responsive header row: title block + actions                                |
| `.admin-eyebrow`     | Yellow pill above the page title                                            |
| `.admin-title`       | Display-font page title with responsive clamp                               |
| `.admin-subtitle`    | Muted description under the title                                           |
| `.admin-panel`       | Prominent sticker panel: 4px paper-light border, sticker radius and shadow  |
| `.admin-panel-soft`  | Dense panel: 2px `ink/10` border, sticker radius, small shadow              |
| `.admin-card`        | Small card: 2px `ink/10`, `1.25rem` radius, small shadow                    |
| `.admin-toolbar`     | Wrapped filter/action bar on paper-light                                    |
| `.admin-table-wrap`  | Rounded, bordered, scrollable table container                               |
| `.admin-table`       | Table typography, header, row dividers and hover                            |
| `.admin-label`       | Uppercase 11px extrabold field label                                        |
| `.admin-help`        | Muted helper text                                                           |
| `.admin-error`       | Signal-colored validation text                                              |
| `.admin-checkbox`    | Ink border, green accent                                                    |
| `.admin-badge`       | Pill badge with 2px soft border                                             |
| `.admin-empty`       | Dashed empty state with sticker radius                                      |
| `.admin-divider`     | 2px ink/10 horizontal separator                                             |
| `.admin-icon-button` | 44px round icon action with sticker shadow                                  |

Usage:

```tsx
<main className="admin-page">
  <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
    <header className="admin-page-header">
      <div>
        <span className="admin-eyebrow">Panel</span>
        <h1 className="admin-title mt-2">Animales</h1>
        <p className="admin-subtitle">Gestión de rescates y adopciones.</p>
      </div>
      <div className="admin-toolbar">{/* filters or actions */}</div>
    </header>

    <section className="admin-panel-soft p-5">{/* content */}</section>
  </div>
</main>
```

Rules:

- Prefer `admin-panel-soft` or `admin-card` for dense admin content. Reserve `admin-panel`
  for the main dashboard blocks and prominent confirmations.
- `admin-page` already includes horizontal and bottom padding. Do not wrap it in another
  padded container.
- `admin-title` is only for the page `h1`. Panel headings use the display font at
  `text-xl` or `text-2xl`.
- Every icon-only action uses `admin-icon-button` and an `aria-label`.
- Badges use `.admin-badge` plus semantic token colors, never raw gray/blue classes.

### 7.10 Overlays and feedback

#### Modal

`src/components/Modal/index.tsx`

- Full-screen sheet on mobile, centered dialog from 425px.
- 4px `paper-light` border, 2rem radius, sticker shadow.
- Overlay is `ink` at 60%.
- Header holds only the close button; content scrolls inside.
- The trigger uses `getButtonClass()` or a documented custom button style.

#### ConfirmDialog

`src/components/ConfirmDialog.tsx`

- Native `<dialog>` with `showModal()`, ESC handling and backdrop click.
- Variants: `danger` (`bg-signal text-white`), `warning` (`bg-sun text-ink`),
  `primary` (`bg-green-forest text-paper`).
- Message text is `text-ink/75`; actions are pill buttons with sticker shadows.
- Use it for destructive actions instead of `window.confirm`.

#### Toasts

- Toasts are styled globally in `globals.css`: paper-light shell, 3px border, sticker
  radius and sun progress bar.
- Use `handleToast()` for short messages and `handlePromiseToast()` for async operations.
- Do not restyle toasts per page.

#### Inline feedback

| State   | Recipe                                               |
| ------- | ---------------------------------------------------- |
| Info    | `border-sun bg-sun/15 text-ink`                      |
| Success | `border-green-forest/30 bg-green-forest/10 text-ink` |
| Warning | `border-sun bg-sun/15 text-ink` with `admin-help`    |
| Error   | `border-signal/30 bg-signal/10 text-signal`          |
| Loading | `admin-empty` with a spinner or `Loader`             |
| Empty   | `admin-empty`                                        |

### 7.11 Data display

#### Tables

```tsx
<div className="admin-table-wrap">
  <table className="admin-table">
    <thead>
      <tr>
        <th>Nombre</th>
        <th>Estado</th>
        <th className="text-right">Acciones</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td className="font-semibold text-ink">Beba</td>
        <td>
          <span className="admin-badge bg-green-forest/15 text-ink">Disponible</span>
        </td>
        <td>
          <div className="flex justify-end gap-2">
            <button type="button" className="admin-icon-button" aria-label="Editar">
              <EditIcon size={16} title="Editar" />
            </button>
          </div>
        </td>
      </tr>
    </tbody>
  </table>
</div>
```

Rules:

- Never use `border-gray-*`, `bg-white` or `rounded-lg` in tables.
- Header labels are uppercase, 11px, extrabold and `ink/60`.
- Row dividers are `ink/5` provided by `.admin-table`.
- Hover is a soft paper tint.
- Actions are right-aligned and use `admin-icon-button` or small pill buttons.
- Tables scroll horizontally inside `admin-table-wrap`; never let the page overflow.

#### Pagination

`src/components/Pagination.tsx` already uses sticker pills and 44px targets. Keep it for
any paginated list.

#### Stat cards

```tsx
<article className="admin-panel flex items-start gap-4 p-5">
  <span className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-paper-light bg-green-dark text-paper-light shadow-sticker-sm">
    <PetsIcon size={24} title="Animales" />
  </span>
  <div>
    <p className="text-[11px] font-extrabold uppercase tracking-wide text-ink/55">Total animales</p>
    <p className="mt-1 font-display text-5xl font-extrabold leading-none text-ink">816</p>
    <p className="mt-2 text-xs font-semibold text-ink/60">En el período seleccionado</p>
  </div>
</article>
```

Rules:

- Metric number uses the display font and `leading-none`.
- Icon circle uses one of the semantic color pairs:
  `green-dark`/`paper-light`, `green-forest`/`paper-light` or `sun`/`ink`.
- Do not put long copy inside a metric card.

### 7.12 Admin forms

```tsx
<div className="flex flex-col gap-4">
  <div>
    <label htmlFor="animal-name" className="admin-label">
      Nombre
    </label>
    <input id="animal-name" className="sticker-input" placeholder="Ej: Luna" />
    <p className="admin-help">El nombre se muestra en la ficha pública.</p>
  </div>

  <div>
    <label htmlFor="animal-status" className="admin-label">
      Estado
    </label>
    <select id="animal-status" className="sticker-input">
      <option>Disponible</option>
      <option>Adoptado</option>
    </select>
  </div>

  <div>
    <label htmlFor="animal-notes" className="admin-label">
      Notas
    </label>
    <textarea id="animal-notes" className="sticker-input min-h-24" />
    <p className="admin-error">Este campo es obligatorio.</p>
  </div>

  <div className="flex items-center gap-2">
    <input id="animal-visible" type="checkbox" className="admin-checkbox" />
    <label htmlFor="animal-visible" className="text-sm font-semibold text-ink">
      Visible en el sitio
    </label>
  </div>
</div>
```

Rules:

- Every input has a visible `<label>` with `htmlFor`.
- Use `sticker-input` for text, email, date, number, select and textarea.
- Checkboxes and radios use `admin-checkbox`; place the label next to the control.
- Use `admin-help` for guidance and `admin-error` for validation.
- Buttons inside forms use `getButtonClass()` with `min-h-10 px-4 py-2 text-sm`.
- File uploads keep the existing `UploadImages` and `UploadPdf` components.

### 7.13 Admin navigation

`src/app/plam-admin/layout.tsx`

- Desktop sidebar is sticky under the global header and collapsible.
- Mobile uses a sticky top bar plus a full-height drawer.
- Navigation items are defined in `NAV_ITEMS` with `label`, `href`, `icon` and
  `requiredRole`.
- Role visibility uses `RoleGuard`; route access uses `ProtectedRoute`.
- Active state uses `aria-current="page"` and the sun pill.
- The “Confirmar” item is only shown to emails in `NEXT_PUBLIC_SEGUIMIENTO_ADMIN_EMAILS`.
- The footer actions are “Revalidar caché” (admin) and “Ver sitio”.
- Navigation closes automatically after a route change on mobile.
- The sidebar itself is `overflow-hidden`; the nav scrolls inside an
  `admin-sidebar-scroll` container with a thin, inset scrollbar so it never crosses the
  rounded sticker border.
- The scrollbar remains visible and draggable; it is not hidden.
- The collapse button stays outside the scroll area, pinned to the bottom.
- The mobile drawer uses the same inner scroll container.

### 7.14 Media and images

- Admin thumbnails: `h-14 w-14` or `h-16 w-16`, `rounded-2xl border-2 border-ink/10`,
  `bg-paper`, `object-cover`.
- Large previews: `rounded-sticker border-4 border-paper-light shadow-sticker`.
- Always use `next/image` with `width`/`height` or `fill` inside a sized container.
- Use `object-cover` for photos and `object-contain` for logos.
- Provide meaningful `alt` text; decorative images use `alt=""`.
- Upload previews use a `paper` background and a dashed `ink/15` border.

### 7.15 Admin component inventory

| Need                        | Use                                              |
| --------------------------- | ------------------------------------------------ |
| Page title and actions      | `admin-page-header` + `admin-title`              |
| Prominent block             | `admin-panel`                                    |
| Dense block                 | `admin-panel-soft` or `admin-card`               |
| Table                       | `admin-table-wrap` + `admin-table`               |
| Filter bar                  | `admin-toolbar`                                  |
| Form field                  | `sticker-input` + `admin-label`                  |
| Empty state                 | `admin-empty`                                    |
| Icon action                 | `admin-icon-button`                              |
| Status chip                 | `admin-badge`                                    |
| Confirmation                | `ConfirmDialog`                                  |
| Form in a dialog            | `Modal`                                          |
| Pagination                  | `Pagination`                                     |
| Floating create/edit action | `FloatButton`                                    |
| Charts                      | `Chart` + `CHART_COLORS`                         |
| Loading                     | `Loader`                                         |
| Search                      | `SearchBox`                                      |
| Timeline event              | `TransactionCard`                                |
| Calendar event              | `EventModal`                                     |
| Applicant contacts          | `ApplicantContactsSection`                       |
| Applicant profile link      | `ApplicantProfileButton`                         |
| Internal notes              | `FormChat`                                       |
| Parent selection            | `ParentSelectionSection` / `ParentSelectorModal` |
| Image/PDF upload            | `UploadImages` / `UploadPdf`                     |
| Back navigation             | `ReturnButton`                                   |

### 7.16 Admin wrong vs right

```tsx
// Wrong: cold gray palette, neutral shadow, sharp radius
<div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">

// Right: warm admin card
<div className="admin-card p-4">
```

```tsx
// Wrong: gradient page background
<div className="min-h-screen bg-gradient-to-tr from-paper to-sun">

// Right: paper texture with admin padding
<main className="admin-page paper-section">
```

```tsx
// Wrong: white text on a yellow surface
<button className="bg-sun text-white">Guardar</button>

// Right: ink text on yellow
<button className="bg-sun text-ink">Guardar</button>
```

```tsx
// Wrong: raw table with gray dividers
<table className="w-full text-gray-700">
  <thead className="bg-gray-100">
    ...
  </thead>
</table>

// Right: shared admin table
<div className="admin-table-wrap">
  <table className="admin-table">...</table>
</div>
```

### 7.17 Share poster builder

`src/app/(main)/adopta/[id]/compartir` is a tool, not a marketing page. Its surrounding
chrome stays neutral so the poster colors remain the focus.

| Element           | Recipe                                                                                                                                       |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Page              | `bg-paper`                                                                                                                                   |
| Control panels    | `CONTROL_PANEL_CLASS`: `bg-paper-light border-2 border-ink/10 rounded-sticker shadow-sticker-sm`                                             |
| Option cards      | `OPTION_BASE` + `OPTION_SELECTED` (`border-green-forest bg-green-forest/10`) or `OPTION_IDLE` (`border-ink/10 hover:border-green-forest/40`) |
| Toggles           | `StickerSwitch` (green track, paper-light thumb)                                                                                             |
| Sliders           | `accent-green-forest`                                                                                                                        |
| Primary action    | `getButtonClass('primary', 'min-h-11 px-5 py-2.5 text-sm')`                                                                                  |
| Loading skeletons | `animate-pulse rounded-2xl bg-ink/10`                                                                                                        |
| Poster palettes   | Keep the scheme colors: they are generated content, not UI chrome                                                                            |

Rules:

- Do not use `sun` as the page or panel background in this tool.
- Do not use `signal` for selected options or toggles. Reserve it for errors and destructive
  actions.
- Option cards must be `<button type="button" aria-pressed>` whenever they behave as a
  single choice.
- The toggle is a shared component so every switch in the builder stays identical.

### 7.18 Adoption poster

`src/app/(main)/adopta/[id]/compartir/components/SharePreview.tsx`

- The individual poster uses a full-bleed animal photo with a dark gradient overlay.
- The animal name and title use `PosterStickerText`: a canvas renders the text with a
  dark inner stroke and a paper-light outer stroke. Canvas keeps the preview and the
  html2canvas capture pixel-identical because the download copies the bitmap, and it
  gives exact control over letter spacing without text shadows.
- The canvas draws with the Baloo 2 web font after `document.fonts.load`, and it
  preserves the original text case instead of forcing uppercase.
- Do not use the CSS `StickerText` component in the poster: its pseudo-elements and grid
  are not captured correctly by html2canvas.
- Do not stack multiple text nodes for the outline (`-webkit-text-stroke` layers):
  html2canvas misaligns them in the download. Do not render the name or title with SVG
  `<text>`: the browser does not embed the web font reliably, so the download falls back
  to a different typeface.
- The title is plain display text below the name with the same layered outline; there is
  no background shape. A small positive letter-spacing keeps the outline of adjacent
  letters from merging.
- Information pills are built only from real animal data:
  - Age and life stage.
  - Compatibility.
  - Sterilization status.
  - Availability.
  - Gender and size.
  - Optional free-text note.
- Pill backgrounds follow the selected scheme (primary, secondary and accent). Text and
  border colors are recalculated for contrast, falling back to ink or paper-light when the
  scheme pair does not reach 4.5:1.
- The poster title uses the scheme primary fill, the scheme accent inner outline and a
  paper-light outer border, all drawn as canvas strokes.
- “Primera vacuna” and “Seguimiento” are not hardcoded on individual posters.
- The default scheme is `Clásico PLAM` (`sun`, `green-dark`, `ink`).
- The pill block is adjusted from a floating `AdjustmentModal` opened with “Píldoras”:
  text size (5–26px) plus X/Y position. Pill text is generated from animal data and is not
  editable. Padding, gap, icon size and border scale with the pill size.
- The pill block can also be dragged directly on the poster. Drag and sliders share the
  same offsets, clamped to ±70px horizontally and ±120px vertically.
- The background image is adjusted from a floating `AdjustmentModal` opened with “Ajustar
  imagen”: zoom, previous/next image, and X/Y position sliders. There is no “arrastrar”
  hint.
- Both panels are draggable by their “Arrastrar” handle, like the litter image popup.
- While a slider is held or the panel is being dragged, the panel fades to 16% opacity so the
  poster behind it stays visible. It returns to full opacity on release.
- They live outside the captured poster, so their controls never appear in the exported
  image. They close with the X or Escape.
- Controls that cannot act in the current mode are not rendered. In litter mode, the
  individual-only “Datos del animal” panel, background/pill buttons and their hint are
  hidden; the litter mode switch is hidden when the animal has no litter.
- The footer is transparent: logo, phones and URL each have their own sticker box, and
  the QR renders directly with its own light modules instead of a wrapper card.
- Capture uses `scale: 3`; the 3:4 poster exports at roughly 972 × 1296.

### 7.19 Litter poster

`LitterGridSection` + `SharePreview` litter branch.

- Background: selected scheme primary (default `sun`) with white and ink polka dots.
- Header: logo sticker, litter name in a `signal` pill with hearts, count/species headline in
  paper-light with a dark outline, and a subtitle pill.
- The headline follows the title selector: `EN ADOPCIÓN` renders “4 cachorritos en
  adopción”, `NECESITA TRANSITORIO` and `NECESITA TU AYUDA` use the matching verb, and a
  custom title is shown verbatim without the count or species. Its size follows the shared
  title size control.
- Subtitle: the editable `litterSubtitle`; fallback is the first animal age plus
  “Rescatados y listos para adopción”.
- Grid: rows of sticker cards with paper-light borders, slight alternating rotation, paw
  icon, animal photo, and `PosterStickerText` at the bottom. The name uses the scheme
  primary fill, the gender uses `pink`, `sun` or `paper-light`, and both keep the ink
  outline plus the paper-light outer border.
- The card name size is adjustable from the litter panel. The automatic default is 14 px
  for up to 4 animals, 12 px for 5–6 and 10 px for 7 or more; “Auto” restores it after a
  manual change.
- Footer: fixed institutional line
  “Adopción responsable · Seguimiento · Castración obligatoria” plus a phone CTA using the
  first selected contact.
- The header, grid and footer use explicit absolute positions inside the 3:4 or 9:16 poster
  so html2canvas cannot push the footer out of the captured area.
- The “Ajustar” controls are hidden until card hover on pointer devices and are always
  visible on touch. They are excluded from the capture.

### 7.20 Loader

`src/components/Loader/index.tsx` is the full-screen loading state.

- Background: `bg-green-forest` with `paper-light` text. Never `bg-sun`.
- Logo: paper-light circular sticker with `border-4 border-paper-light` and `shadow-sticker-lg`.
- Text: `font-display text-3xl font-extrabold text-paper-light`.
- Bones: `animate-bone-drift` with negative animation delays so several bones are
  mid-flight from the first frame. This also keeps them visible during short loads.
- The dots keep the GSAP timeline and use `aria-hidden`.
- `motion-reduce:hidden` removes the bones when the user prefers reduced motion.
- The loader sits at `z-50`; the global header stays above it at `z-[60]`.

## 8. Motion

### 8.1 Interaction timing

| Motion                | Duration / easing                                |
| --------------------- | ------------------------------------------------ |
| Hover lift and shadow | 200ms ease                                       |
| Card photo zoom       | 300ms ease                                       |
| Button press          | 200ms ease                                       |
| Toast entrance        | 300ms ease                                       |
| Scroll reveal         | GSAP `power3.out`, 0.6s to 1s                    |
| Text line stagger     | GSAP `power3.out`, 0.6s, 0.08s stagger           |
| Adoption autoplay     | 5s interval, smooth scroll unless reduced motion |

### 8.2 Keyframe tokens

| Token                 | Behavior                             |
| --------------------- | ------------------------------------ |
| `animate-rise`        | Fade and translate up 18px in 500ms  |
| `animate-wiggle`      | Entrance with delay and fade-up      |
| `animate-wiggle-soft` | Gentle ±1.5° rotation loop           |
| `animate-float`       | 6px vertical float loop              |
| `animate-marquee`     | Linear 32s marquee for sponsor logos |

### 8.3 Motion rules

- Motion must be functional or playful, never distracting.
- Never animate more than one large element at a time in the same viewport.
- Hover effects are limited to small translations, rotations and shadows.
- All non-essential animation must respect `prefers-reduced-motion`.
- Carousels disable autoplay under reduced motion.
- `RevealSection` returns early and renders static content under reduced motion.
- Do not animate layout properties (`width`, `height`, `top`, `left`) when a transform works.

### 8.4 Admin motion

- Admin uses less motion than the public site. Prioritize clarity.
- Allowed: hover lifts on panels and icon buttons, sidebar width transition, modal entrance,
  toast entrance and dashboard counter/cards entrance.
- Forbidden: tilting table rows, animating form controls, continuous background motion.
- Dashboard GSAP entrance keeps `back.out` easing with short durations; it must not delay
  access to the data.
- Sidebar collapse uses a 300ms width transition and keeps icons stable.
- The revalidate button shows a spinning refresh icon while the request is in flight.
- Respect `prefers-reduced-motion` for any new admin animation.

---

## 9. Accessibility

### 9.1 Focus

The global focus style is:

```css
:focus-visible {
  outline: 3px solid var(--color-green-forest);
  outline-offset: 3px;
}
```

- Never remove focus outlines without providing an equally visible replacement.
- Inputs use their own focus glow, but keyboard focus remains visible.
- Icon-only controls need `aria-label` and a 44px minimum hit area.

### 9.2 Contrast

Approximate contrast ratios for common pairs:

| Pair                            | Ratio  | Notes                                        |
| ------------------------------- | ------ | -------------------------------------------- |
| `ink` on `paper`                | ~14:1  | Default body copy                            |
| `ink` on `paper-light`          | ~15:1  | Cards and inputs                             |
| `paper-light` on `green-forest` | ~4.9:1 | Primary buttons, AA for normal text          |
| `paper-light` on `green-dark`   | ~8.5:1 | Dark sections                                |
| `ink` on `sun`                  | ~11:1  | Accents and eyebrows                         |
| `white` on `signal`             | ~4.3:1 | Use bold or large text only; avoid long copy |

Rules:

- Body copy uses `text-ink` or `text-ink/70`, never lighter than `/60` for essential text.
- `signal` surfaces use bold display text or short labels.
- Never rely on color alone for status. Pair color with text or an icon.
- Error and success messages include readable text.

### 9.3 Touch and mobile

- Minimum interactive target: 44×44px.
- Carousel arrows use `h-11 w-11`.
- Spacing between adjacent targets is at least 8px.
- Forms use full-width inputs and large submit buttons.
- Hover-only information must also be available on tap or focus.

### 9.4 Semantics

- Use `<section>` with headings for page sections.
- Use `<article>` for cards that represent a single item.
- Use `<button type="button">` for actions and links for navigation.
- Carousels expose `aria-roledescription="carrusel"` and a descriptive `aria-label`.
- Images need meaningful `alt` text; decorative images use empty `alt`.
- The current page in navigation uses `aria-current="page"`.

---

### 9.5 Admin accessibility

- Sidebar links expose `aria-current="page"` on the active route.
- The mobile menu button exposes `aria-expanded`.
- The drawer closes with a labelled backdrop button and a labelled close button.
- Tables include a `<caption className="sr-only">` or an accessible heading.
- Every icon-only action has an `aria-label` and a 44px target.
- Form errors are text, not color-only, and are associated with their field where possible.
- The admin uses the same global `:focus-visible` ring as the public site.
- Modals keep native focus behavior; `ConfirmDialog` uses `<dialog>`.
- Avoid `window.confirm` and `window.alert`; use `ConfirmDialog` and toasts.

## 10. Content and microcopy

- Language: Spanish (Uruguay), warm and direct.
- Use “vos” forms: “Adoptá”, “Conocé”, “Sumate”, “Escribinos”.
- Prefer short sentences and concrete benefits.
- Eyebrows are 1 to 3 words, uppercase: “Finales felices”, “Gracias”, “Comunidad”.
- Buttons are verbs or short actions: “Quiero adoptar”, “Ver todos”, “Doná ahora”.
- Avoid corporate jargon, cold passive voice and exclamation overload.
- Dates use `es-UY` formatting.
- Numbers use `toLocaleString('es-UY')`.

---

## 11. Do and don't

### Do

- Use tokens from `globals.css` and recipes from `uiStyles.ts`.
- Keep the paper background, paper-light cards and ink text.
- Use `getStickerTilt` with a stable seed for cards.
- Let carousels bleed to the viewport edges.
- Keep display type for short text and body type for reading.
- Provide reduced-motion and keyboard paths.
- Reuse `SectionHeading`, `StickerText`, `Sticker`, `SmartLink` and `getButtonClass`.

### Don't

- Don't reintroduce `brutal-*`, `cream-light`, `amber-sunset`, `caramel-deep` or
  `shadow-brutal*`.
- Don't hard-code hex colors or font families in components.
- Don't use pure black or pure white surfaces.
- Don't tilt forms, buttons, navigation or long text.
- Don't put a carousel inside a constrained container.
- Don't add new button variants without updating `uiStyles.ts` and this document.
- Don't use the display font for paragraphs.
- Don't animate without a reduced-motion fallback.

---

## 12. Copy-ready recipes

### 12.1 Standard section

```tsx
<section className="paper-section border-b-2 border-ink/10 px-4 py-16 sm:px-6 lg:px-8">
  <div className="mx-auto w-full max-w-6xl">
    <SectionHeading
      eyebrow="Comunidad"
      title="Seguinos en nuestras redes"
      description="Publicamos rescates, adopciones y formas de ayudar."
    />
    {/* content */}
  </div>
</section>
```

### 12.2 Full-bleed carousel section

```tsx
<section className="paper-section border-b-2 border-ink/10 py-16">
  <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
    <SectionHeading
      eyebrow="Finales felices"
      title="Adopciones recientes"
      description="Animales que encontraron su familia."
    />
  </div>
  <div className="mt-8">
    <AdoptionCarousel adoptions={recentAdoptions} viewAllHref="/adopta/adoptados" />
  </div>
</section>
```

### 12.3 Sticker card

```tsx
const cardTilt = getStickerTilt(animal.id);

<Link
  href={`/adopta/${animal.id}`}
  className={`group flex h-full flex-col overflow-hidden rounded-sticker border-4 border-paper-light bg-paper-light shadow-sticker transition-all duration-200 hover:-translate-y-1 hover:rotate-[-0.3deg] hover:shadow-sticker-lg ${cardTilt}`}
>
  <div className="aspect-square overflow-hidden bg-paper">
    <Image
      src={animal.image.imgUrl}
      alt={animal.image.imgAlt}
      width={600}
      height={600}
      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
    />
  </div>
  <div className="flex flex-1 flex-col gap-2 bg-paper-light p-4">
    <p className="text-xs font-extrabold uppercase tracking-wide text-ink/55">{attributes}</p>
    <span className="mt-auto text-xs font-extrabold uppercase tracking-wide text-green-forest">
      Ver perfil <span aria-hidden="true">→</span>
    </span>
  </div>
</Link>;
```

### 12.4 Form field

```tsx
<div className="flex flex-col gap-1">
  <label htmlFor="contact-name" className={LABEL_BASE}>
    Nombre
  </label>
  <input id="contact-name" name="name" className={INPUT_BASE} placeholder="Ej: Luna" />
</div>
```

### 12.5 Button

```tsx
<button type="button" className={getButtonClass('primary')}>
  Guardar cambios
</button>

<SmartLink href="/donaciones" variant="donate">
  Doná ahora
  <span aria-hidden="true">→</span>
</SmartLink>
```

---

### 12.6 Admin page

```tsx
<main className="admin-page">
  <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
    <header className="admin-page-header">
      <div className="min-w-0">
        <span className="admin-eyebrow">Panel</span>
        <h1 className="admin-title mt-2">Animales</h1>
        <p className="admin-subtitle">Gestioná rescates, adopciones y estados del refugio.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={getButtonClass('primary', 'min-h-10 px-4 py-2 text-sm')}>
          + Nuevo animal
        </button>
      </div>
    </header>

    <section className="admin-panel-soft p-5">{/* content */}</section>
  </div>
</main>
```

### 12.7 Admin table

```tsx
<div className="admin-table-wrap">
  <table className="admin-table">
    <caption className="sr-only">Animales registrados</caption>
    <thead>
      <tr>
        <th>Nombre</th>
        <th>Estado</th>
        <th className="text-right">Acciones</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td className="font-semibold text-ink">Beba</td>
        <td>
          <span className="admin-badge bg-green-forest/15 text-ink">Disponible</span>
        </td>
        <td>
          <div className="flex justify-end gap-2">
            <button type="button" className="admin-icon-button" aria-label="Editar a Beba">
              <EditIcon size={16} title="Editar" />
            </button>
          </div>
        </td>
      </tr>
    </tbody>
  </table>
</div>
```

### 12.8 Admin form

```tsx
<form className="admin-panel-soft flex flex-col gap-4 p-5">
  <div>
    <label htmlFor="name" className="admin-label">
      Nombre
    </label>
    <input id="name" className="sticker-input" placeholder="Ej: Luna" />
  </div>

  <div>
    <label htmlFor="status" className="admin-label">
      Estado
    </label>
    <select id="status" className="sticker-input">
      <option>Disponible</option>
      <option>Adoptado</option>
    </select>
  </div>

  <div className="flex flex-wrap gap-2">
    <button type="submit" className={getButtonClass('primary', 'min-h-10 px-4 py-2 text-sm')}>
      Guardar cambios
    </button>
    <button type="button" className={getButtonClass('secondary', 'min-h-10 px-4 py-2 text-sm')}>
      Cancelar
    </button>
  </div>
</form>
```

## 13. New component checklist

Before merging a new UI component:

- [ ] Colors use tokens, not hex values.
- [ ] Typography uses Nunito, Baloo 2 or Caveat according to role.
- [ ] Interactive surfaces use the sticker card or button recipe.
- [ ] Card rotations use `getStickerTilt` with a stable seed.
- [ ] Hover state lifts, rotates slightly or changes shadow, not size.
- [ ] Focus-visible remains visible.
- [ ] Touch targets are at least 44px.
- [ ] Text contrast is at least 4.5:1 for body copy.
- [ ] Reduced-motion path exists for animation.
- [ ] Carousels are full-bleed and keyboard accessible.
- [ ] Mobile layout verified at 390px.
- [ ] Desktop layout verified at 1440px.
- [ ] `pnpm run check:design` passes.
- [ ] `pnpm exec tsc --noEmit` and ESLint pass.
- [ ] This document is updated if a new pattern or token is introduced.

Admin-specific checklist:

- [ ] Page starts with `admin-page` and uses `admin-page-header`.
- [ ] Tables use `admin-table-wrap` and `admin-table`.
- [ ] Forms use `sticker-input`, `admin-label` and `admin-help`.
- [ ] Dense panels use `admin-panel-soft` or `admin-card`.
- [ ] Icon actions use `admin-icon-button` with `aria-label`.
- [ ] No `gray-*`, `blue-*`, `bg-white`, `rounded-lg` or neutral shadows.
- [ ] Page works with the desktop sidebar collapsed and with the mobile drawer.
- [ ] The last control is not hidden behind `FloatButton` or WhatsApp.

---

## 14. File map

| Path                                        | Responsibility                              |
| ------------------------------------------- | ------------------------------------------- |
| `src/app/globals.css`                       | Tokens, utilities, textures, toast shell    |
| `src/lib/uiStyles.ts`                       | Button, card, badge, input, section recipes |
| `src/lib/stickerTilt.ts`                    | Deterministic card rotation                 |
| `src/lib/sponsorColors.ts`                  | Stored sponsor tones and their classes      |
| `src/lib/chartColors.ts`                    | D3 chart palette mirroring the tokens       |
| `scripts/check-design-system.mjs`           | Fails on forbidden classes and legacy names |
| `src/app/plam-admin/layout.tsx`             | Admin shell, sidebar and mobile drawer      |
| `src/components/Chart/index.tsx`            | D3 charts with readable labels              |
| `src/components/Loader/index.tsx`           | Green loading screen with drifting bones    |
| `src/app/(main)/adopta/[id]/compartir`      | Share poster builder and image controls     |
| `.../components/SharePreview.tsx`           | Individual and litter poster composition    |
| `.../components/poster/*`                   | Poster name, title, pills and footer        |
| `.../components/LitterGridSection.tsx`      | Litter card grid and image adjust popup     |
| `.../components/ImageAdjustmentPanel.tsx`   | Floating zoom and position panel            |
| `src/components/Modal/index.tsx`            | Sticker modal                               |
| `src/components/ConfirmDialog.tsx`          | Destructive confirmation dialog             |
| `src/components/Pagination.tsx`             | Sticker pagination                          |
| `src/components/ui/StickerText.tsx`         | Plotter-cut text                            |
| `src/components/ui/Sticker.tsx`             | Rotated accent label                        |
| `src/components/ui/StickerSwitch.tsx`       | Accessible green sticker switch             |
| `src/components/ui/SectionHeading.tsx`      | Eyebrow + title + description               |
| `src/components/ui/ActionPanel.tsx`         | Large CTA panel                             |
| `src/components/Card/index.tsx`             | Animal card                                 |
| `src/components/AdoptionCard/index.tsx`     | Adopted animal card                         |
| `src/components/AdoptionCarousel/index.tsx` | Recent adoptions carousel                   |
| `src/components/LogoCarousel/index.tsx`     | Sponsor marquee / static grid               |
| `src/components/RevealSection/index.tsx`    | GSAP scroll reveal                          |
| `src/app/layout.tsx`                        | Font loading                                |

---

## 15. Change log

### November 2026 — Admin redesign

- Added the `admin-*` primitives for pages, headers, panels, tables, forms, badges, empty
  states, icon buttons and toolbars.
- Rebuilt the admin shell with a collapsible green sticker sidebar, a mobile top bar and a
  full-height drawer.
- Migrated every admin page and shared admin component from gray/blue utilities to the
  paper, ink, sun, signal and green tokens.
- Normalized admin radii, borders, shadows, headings, labels and page padding.
- Restyled the dashboard, chart panels, metrics and recent-events list.
- Added `chartColors.ts` and readable pie labels.
- Updated the floating action button, modal styles and shared admin cards.
- Added `scripts/check-design-system.mjs` and the `pnpm run check:design` command to catch
  forbidden classes and legacy tokens.
- Added the share poster builder rules: neutral chrome, green selection and the shared
  `StickerSwitch`.
- Reworked the loader with a forest-green background and CSS bone drift that starts
  mid-flight, so bones are visible even on short loads.
- Redesigned the individual adoption poster with a full-bleed photo, sticker name, plain
  title and data-driven pills.
- Added floating adjustment modals for the background image and the pill block.
- Added pill size and position controls without exposing pill text editing, plus direct
  drag on the poster.
- Redesigned the litter poster with the yellow polka-dot layout, sticker cards, fixed policy
  line and phone CTA.
- Added public/admin rules, forbidden classes and admin recipes to this document.

### November 2026 — Design system cleanup

- Removed legacy neo-brutalist aliases: `brutal-*` utilities and `--shadow-brutal-*`
  custom properties.
- Renamed `.brutal-input` to `.sticker-input`.
- Removed legacy palette aliases `cream-light`, `amber-sunset` and `caramel-deep`;
  migrated all usages to `paper`, `sun` and `signal` with no visual change.
- Updated `AGENTS.md` and `tailwind.config.js` to point at the real source of truth.
- Added this document.
